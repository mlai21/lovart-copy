import { NextResponse } from "next/server";

import { getRouteContext } from "@/lib/api-auth";
import {
  DEFAULT_IMAGE_GENERATION_CONFIGS,
  GPT_IMAGE2_ASPECT_RATIOS,
  IMAGE_RESOLUTIONS,
  MODEL_REFERENCE_LIMITS,
  NANO_BANANA_ASPECT_RATIOS,
  OUTPUT_FORMATS,
  normalizeGptImage2Config,
  type GptImage2Config,
  type NanoBananaConfig,
} from "@/lib/image-generation-config";
import {
  IMAGE_GENERATION_MODEL_IDS,
  type ImageGenerationModelId,
} from "@/lib/image-generation-models";

type GenerationRequest = {
  config?: Partial<GptImage2Config & NanoBananaConfig>;
  modelId?: ImageGenerationModelId;
  projectId?: string;
  prompt?: string;
  referenceAssetIds?: string[];
};

function isModelId(value: unknown): value is ImageGenerationModelId {
  return (
    typeof value === "string" &&
    IMAGE_GENERATION_MODEL_IDS.includes(value as ImageGenerationModelId)
  );
}

function getKieCreateTaskUrl() {
  const baseUrl = process.env.KIE_API_BASE_URL ?? "https://api.kie.ai";

  return `${baseUrl.replace(/\/$/, "")}/api/v1/jobs/createTask`;
}

function asResolution(value: unknown) {
  return IMAGE_RESOLUTIONS.includes(value as (typeof IMAGE_RESOLUTIONS)[number])
    ? (value as (typeof IMAGE_RESOLUTIONS)[number])
    : "1K";
}

function toGenerationJobResponse(job: {
  created_at: string;
  error_message: string | null;
  id: string;
  model_id: ImageGenerationModelId;
  prompt: string;
  provider_task_id: string | null;
  status: "draft" | "submitted" | "succeeded" | "failed" | "canceled";
  updated_at: string;
}) {
  return {
    createdAt: job.created_at,
    errorMessage: job.error_message,
    id: job.id,
    modelId: job.model_id,
    prompt: job.prompt,
    providerTaskId: job.provider_task_id,
    status: job.status,
    updatedAt: job.updated_at,
  };
}

async function createGenerationJob(
  supabase: Awaited<ReturnType<typeof getRouteContext>>["supabase"],
  input: {
    errorMessage?: string;
    modelId: ImageGenerationModelId;
    projectId: string;
    prompt: string;
    providerTaskId?: string;
    requestPayload: Record<string, unknown>;
    responsePayload: Record<string, unknown>;
    status: "submitted" | "failed";
    userId: string;
  },
) {
  const { data, error } = await supabase
    .from("generation_jobs")
    .insert({
      error_message: input.errorMessage ?? null,
      model_id: input.modelId,
      project_id: input.projectId,
      prompt: input.prompt,
      provider_task_id: input.providerTaskId ?? null,
      request_payload: input.requestPayload,
      response_payload: input.responsePayload,
      status: input.status,
      user_id: input.userId,
    })
    .select(
      "id,model_id,provider_task_id,status,prompt,error_message,created_at,updated_at",
    )
    .single();

  if (error) {
    throw new Error(error.message);
  }

  return toGenerationJobResponse(data);
}

function buildProviderPayload(
  modelId: ImageGenerationModelId,
  prompt: string,
  config: GenerationRequest["config"],
  referenceImageUrls: string[],
) {
  if (modelId === "nano-banana") {
    const aspectRatio = NANO_BANANA_ASPECT_RATIOS.includes(
      config?.aspectRatio as (typeof NANO_BANANA_ASPECT_RATIOS)[number],
    )
      ? (config?.aspectRatio as NanoBananaConfig["aspectRatio"])
      : DEFAULT_IMAGE_GENERATION_CONFIGS["nano-banana"].aspectRatio;
    const outputFormat = OUTPUT_FORMATS.includes(
      config?.outputFormat as (typeof OUTPUT_FORMATS)[number],
    )
      ? (config?.outputFormat as NanoBananaConfig["outputFormat"])
      : DEFAULT_IMAGE_GENERATION_CONFIGS["nano-banana"].outputFormat;

    return {
      input: {
        aspect_ratio: aspectRatio,
        image_input: referenceImageUrls,
        output_format: outputFormat,
        prompt,
        resolution: asResolution(config?.resolution),
      },
      model: "nano-banana-2",
    };
  }

  const rawConfig = {
    aspectRatio: GPT_IMAGE2_ASPECT_RATIOS.includes(
      config?.aspectRatio as (typeof GPT_IMAGE2_ASPECT_RATIOS)[number],
    )
      ? (config?.aspectRatio as GptImage2Config["aspectRatio"])
      : DEFAULT_IMAGE_GENERATION_CONFIGS["gpt-image2"].aspectRatio,
    resolution: asResolution(config?.resolution),
  };
  const normalizedConfig = normalizeGptImage2Config(rawConfig);
  const input: Record<string, unknown> = {
    aspect_ratio: normalizedConfig.aspectRatio,
    prompt,
    resolution: normalizedConfig.resolution,
  };

  if (referenceImageUrls.length > 0) {
    input.input_urls = referenceImageUrls;
  }

  return {
    input,
    model:
      referenceImageUrls.length > 0
        ? "gpt-image-2-image-to-image"
        : "gpt-image-2-text-to-image",
  };
}

export async function POST(request: Request) {
  const context = await getRouteContext();

  if (context.error) {
    return NextResponse.json({ error: context.error }, { status: context.status });
  }

  const body = (await request.json().catch(() => ({}))) as GenerationRequest;
  const projectId = body.projectId?.trim();
  const prompt = body.prompt?.trim();
  const modelId = body.modelId;

  if (!projectId) {
    return NextResponse.json({ error: "缺少项目 ID" }, { status: 400 });
  }

  if (!prompt) {
    return NextResponse.json({ error: "请输入提示词" }, { status: 400 });
  }

  if (prompt.length > 20000) {
    return NextResponse.json({ error: "提示词不能超过 20000 字符" }, { status: 400 });
  }

  if (!isModelId(modelId)) {
    return NextResponse.json({ error: "模型无效" }, { status: 400 });
  }

  const referenceAssetIds = Array.isArray(body.referenceAssetIds)
    ? body.referenceAssetIds
    : [];
  const referenceLimit = MODEL_REFERENCE_LIMITS[modelId];

  if (referenceAssetIds.length > referenceLimit) {
    return NextResponse.json(
      { error: `当前模型最多支持 ${referenceLimit} 张参考图` },
      { status: 400 },
    );
  }

  const { data: project, error: projectError } = await context.supabase
    .from("projects")
    .select("id")
    .eq("id", projectId)
    .single();

  if (projectError || !project) {
    return NextResponse.json({ error: "项目不存在" }, { status: 404 });
  }

  let referenceImageUrls: string[] = [];

  if (referenceAssetIds.length > 0) {
    const { data: assets, error: assetsError } = await context.supabase
      .from("project_assets")
      .select("id,public_url")
      .eq("project_id", projectId)
      .in("id", referenceAssetIds);

    if (assetsError) {
      return NextResponse.json({ error: assetsError.message }, { status: 500 });
    }

    if ((assets ?? []).length !== referenceAssetIds.length) {
      return NextResponse.json({ error: "参考图无效" }, { status: 400 });
    }

    referenceImageUrls = (assets ?? []).map((asset) => asset.public_url);
  }

  const providerPayload = buildProviderPayload(
    modelId,
    prompt,
    body.config,
    referenceImageUrls,
  );
  const requestPayload = {
    ...providerPayload,
    referenceAssetIds,
  };
  const apiKey = process.env.KIE_API_KEY ?? process.env.KIE_AI_API_KEY;

  if (!apiKey) {
    const job = await createGenerationJob(context.supabase, {
      errorMessage: "服务端未配置 KIE_API_KEY",
      modelId,
      projectId,
      prompt,
      requestPayload,
      responsePayload: {},
      status: "failed",
      userId: context.userId,
    });

    return NextResponse.json(
      { error: "服务端未配置 KIE_API_KEY", job },
      { status: 503 },
    );
  }

  const providerResponse = await fetch(getKieCreateTaskUrl(), {
    body: JSON.stringify(providerPayload),
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    method: "POST",
  });
  const responsePayload = (await providerResponse.json().catch(() => ({}))) as {
    code?: number;
    data?: {
      taskId?: string;
    };
    msg?: string;
  };

  if (!providerResponse.ok || responsePayload.code !== 200) {
    const message = responsePayload.msg ?? "生成任务创建失败";
    const job = await createGenerationJob(context.supabase, {
      errorMessage: message,
      modelId,
      projectId,
      prompt,
      requestPayload,
      responsePayload,
      status: "failed",
      userId: context.userId,
    });

    return NextResponse.json({ error: message, job }, { status: 502 });
  }

  const job = await createGenerationJob(context.supabase, {
    modelId,
    projectId,
    prompt,
    providerTaskId: responsePayload.data?.taskId,
    requestPayload,
    responsePayload,
    status: "submitted",
    userId: context.userId,
  });

  await context.supabase
    .from("projects")
    .update({ updated_at: new Date().toISOString() })
    .eq("id", projectId);

  return NextResponse.json({ job });
}
