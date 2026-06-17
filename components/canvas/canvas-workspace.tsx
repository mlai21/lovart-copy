"use client";

/* eslint-disable @next/next/no-img-element */

import {
  Background,
  Controls,
  ReactFlow,
  applyEdgeChanges,
  applyNodeChanges,
  type Edge,
  type EdgeChange,
  type Node,
  type NodeChange,
  type NodeProps,
} from "@xyflow/react";
import {
  ArrowUp,
  ChevronDown,
  ImageIcon,
  Loader2,
  PanelRightClose,
  Plus,
  Settings2,
  X,
} from "lucide-react";
import {
  ChangeEvent,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import { ImageModelIcon } from "@/components/generation";
import { LovartLogo } from "@/components/lovart-logo";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { uploadProjectReferenceImages } from "@/lib/client-project-assets";
import {
  DEFAULT_IMAGE_GENERATION_CONFIGS,
  GPT_IMAGE2_ASPECT_RATIOS,
  IMAGE_RESOLUTIONS,
  MODEL_REFERENCE_LIMITS,
  NANO_BANANA_ASPECT_RATIOS,
  OUTPUT_FORMATS,
  getConfigSummary,
  isGptImage2ResolutionAllowed,
  normalizeGptImage2Config,
  type GptImage2AspectRatio,
  type ImageGenerationConfigs,
  type ImageResolution,
  type NanoBananaAspectRatio,
  type OutputFormat,
} from "@/lib/image-generation-config";
import {
  IMAGE_GENERATION_MODELS,
  IMAGE_GENERATION_MODEL_OPTIONS,
  type ImageGenerationModelId,
} from "@/lib/image-generation-models";
import {
  MAX_REFERENCE_IMAGE_SIZE_BYTES,
  SUPPORTED_REFERENCE_IMAGE_TYPES,
} from "@/lib/project-constants";
import type { GenerationJob, ProjectDetails } from "@/lib/projects";
import { cn } from "@/lib/utils";

type GenerationNodeData = {
  errorMessage?: string | null;
  modelId: ImageGenerationModelId;
  prompt: string;
  providerTaskId?: string | null;
  status: GenerationJob["status"];
};

type CanvasWorkspaceProps = {
  project: ProjectDetails;
};

const nodeTypes = {
  generation: GenerationCanvasNode,
};

function GenerationCanvasNode({ data }: NodeProps) {
  const nodeData = data as GenerationNodeData;
  const model = IMAGE_GENERATION_MODELS[nodeData.modelId];
  const statusLabel =
    nodeData.status === "submitted"
      ? "任务已提交"
      : nodeData.status === "failed"
        ? "创建失败"
        : nodeData.status;

  return (
    <div className="w-64 rounded-lg border border-zinc-200 bg-white p-3 shadow-sm">
      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2">
          <ImageModelIcon modelId={nodeData.modelId} size={20} />
          <span className="truncate text-sm font-medium text-zinc-950">
            {model.name}
          </span>
        </div>
        <span
          className={cn(
            "size-2 rounded-full",
            nodeData.status === "failed" ? "bg-red-500" : "bg-emerald-500",
          )}
        />
      </div>
      <p className="mt-3 line-clamp-3 text-sm leading-5 text-zinc-700">
        {nodeData.prompt}
      </p>
      <div className="mt-3 truncate text-xs text-zinc-400">
        {nodeData.errorMessage ?? nodeData.providerTaskId ?? statusLabel}
      </div>
    </div>
  );
}

function createNodeFromJob(job: GenerationJob, index: number): Node {
  return {
    data: {
      errorMessage: job.errorMessage,
      modelId: job.modelId,
      prompt: job.prompt,
      providerTaskId: job.providerTaskId,
      status: job.status,
    },
    id: job.id,
    position: {
      x: 120 + (index % 3) * 300,
      y: 120 + Math.floor(index / 3) * 180,
    },
    type: "generation",
  };
}

function getInitialNodes(project: ProjectDetails): Node[] {
  if (project.canvasNodes.length > 0) {
    return project.canvasNodes as Node[];
  }

  return [...project.generationJobs].reverse().map(createNodeFromJob);
}

function getInitialEdges(project: ProjectDetails): Edge[] {
  return project.canvasEdges.length > 0 ? (project.canvasEdges as Edge[]) : [];
}

export function CanvasWorkspace({ project }: CanvasWorkspaceProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const hasMountedRef = useRef(false);
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [attachedFiles, setAttachedFiles] = useState<File[]>([]);
  const [configOpen, setConfigOpen] = useState(false);
  const [configs, setConfigs] = useState<ImageGenerationConfigs>({
    "gpt-image2": { ...DEFAULT_IMAGE_GENERATION_CONFIGS["gpt-image2"] },
    "nano-banana": { ...DEFAULT_IMAGE_GENERATION_CONFIGS["nano-banana"] },
  });
  const [edges, setEdges] = useState<Edge[]>(() => getInitialEdges(project));
  const [error, setError] = useState<string | null>(null);
  const [jobs, setJobs] = useState<GenerationJob[]>(project.generationJobs);
  const [modelId, setModelId] =
    useState<ImageGenerationModelId>("gpt-image2");
  const [nodes, setNodes] = useState<Node[]>(() => getInitialNodes(project));
  const [panelWidth, setPanelWidth] = useState(360);
  const [prompt, setPrompt] = useState(project.initialPrompt ?? "");
  const [submitting, setSubmitting] = useState(false);

  const previews = useMemo(
    () =>
      attachedFiles.map((file) => ({
        file,
        url: URL.createObjectURL(file),
      })),
    [attachedFiles],
  );
  const configSummary = getConfigSummary(modelId, configs, attachedFiles.length);
  const currentModel = IMAGE_GENERATION_MODELS[modelId];

  useEffect(() => {
    return () => {
      previews.forEach((preview) => URL.revokeObjectURL(preview.url));
    };
  }, [previews]);

  useEffect(() => {
    if (!hasMountedRef.current) {
      hasMountedRef.current = true;
      return;
    }

    if (saveTimerRef.current) {
      clearTimeout(saveTimerRef.current);
    }

    saveTimerRef.current = setTimeout(() => {
      void fetch(`/api/projects/${project.id}`, {
        body: JSON.stringify({
          canvasEdges: edges,
          canvasNodes: nodes,
        }),
        headers: {
          "Content-Type": "application/json",
        },
        method: "PATCH",
      });
    }, 700);

    return () => {
      if (saveTimerRef.current) {
        clearTimeout(saveTimerRef.current);
      }
    };
  }, [edges, nodes, project.id]);

  const onNodesChange = useCallback((changes: NodeChange[]) => {
    setNodes((currentNodes) => applyNodeChanges(changes, currentNodes));
  }, []);

  const onEdgesChange = useCallback((changes: EdgeChange[]) => {
    setEdges((currentEdges) => applyEdgeChanges(changes, currentEdges));
  }, []);

  const startResize = useCallback(
    (event: React.PointerEvent<HTMLDivElement>) => {
      event.preventDefault();
      const startX = event.clientX;
      const startWidth = panelWidth;

      function handlePointerMove(moveEvent: PointerEvent) {
        const nextWidth = startWidth + startX - moveEvent.clientX;
        setPanelWidth(Math.min(620, Math.max(320, nextWidth)));
      }

      function handlePointerUp() {
        window.removeEventListener("pointermove", handlePointerMove);
        window.removeEventListener("pointerup", handlePointerUp);
      }

      window.addEventListener("pointermove", handlePointerMove);
      window.addEventListener("pointerup", handlePointerUp);
    },
    [panelWidth],
  );

  function addFiles(event: ChangeEvent<HTMLInputElement>) {
    const selectedFiles = Array.from(event.target.files ?? []);
    setError(null);

    for (const file of selectedFiles) {
      if (
        !SUPPORTED_REFERENCE_IMAGE_TYPES.includes(
          file.type as (typeof SUPPORTED_REFERENCE_IMAGE_TYPES)[number],
        )
      ) {
        setError("仅支持 JPG、PNG 或 WEBP 图片");
        event.target.value = "";
        return;
      }

      if (file.size > MAX_REFERENCE_IMAGE_SIZE_BYTES) {
        setError("单张参考图不能超过 30MB");
        event.target.value = "";
        return;
      }
    }

    setAttachedFiles((current) =>
      [...current, ...selectedFiles].slice(0, MODEL_REFERENCE_LIMITS[modelId]),
    );
    event.target.value = "";
  }

  function removeFile(fileToRemove: File) {
    setAttachedFiles((current) => current.filter((file) => file !== fileToRemove));
  }

  function updateGptConfig(updates: Partial<ImageGenerationConfigs["gpt-image2"]>) {
    setConfigs((current) => ({
      ...current,
      "gpt-image2": normalizeGptImage2Config({
        ...current["gpt-image2"],
        ...updates,
      }),
    }));
  }

  function updateNanoConfig(
    updates: Partial<ImageGenerationConfigs["nano-banana"]>,
  ) {
    setConfigs((current) => ({
      ...current,
      "nano-banana": {
        ...current["nano-banana"],
        ...updates,
      },
    }));
  }

  async function submitGeneration() {
    if (!prompt.trim()) {
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      const uploaded = await uploadProjectReferenceImages(project.id, attachedFiles);
      const response = await fetch("/api/generations", {
        body: JSON.stringify({
          config: configs[modelId],
          modelId,
          projectId: project.id,
          prompt,
          referenceAssetIds: uploaded.map((item) => item.asset.id),
        }),
        headers: {
          "Content-Type": "application/json",
        },
        method: "POST",
      });
      const payload = (await response.json()) as {
        error?: string;
        job?: GenerationJob;
      };

      if (payload.job) {
        setJobs((current) => [payload.job!, ...current]);
        setNodes((current) => [
          ...current,
          createNodeFromJob(payload.job!, current.length),
        ]);
      }

      if (!response.ok) {
        setError(payload.error ?? "生成任务提交失败");
        return;
      }

      setAttachedFiles([]);
      setPrompt("");
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "提交失败");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="flex h-screen overflow-hidden bg-white text-zinc-950">
      <section className="relative min-w-0 flex-1 bg-zinc-50">
        <div className="absolute left-4 top-4 z-10 flex items-center gap-3">
          <LovartLogo compact />
          <div className="max-w-64 truncate text-sm font-semibold">
            {project.title}
          </div>
        </div>
        <ReactFlow
          edges={edges}
          fitView
          nodeTypes={nodeTypes}
          nodes={nodes}
          onEdgesChange={onEdgesChange}
          onNodesChange={onNodesChange}
        >
          <Background color="#e8e8e8" gap={24} size={1} />
          <Controls position="bottom-left" showInteractive={false} />
        </ReactFlow>
        {nodes.length === 0 && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center text-sm text-zinc-400">
            <span>
              输入你的想法开始创作，或按{" "}
              <kbd className="rounded-md border border-zinc-200 bg-white px-2 py-1 text-xs text-zinc-500">
                C
              </kbd>{" "}
              开始对话
            </span>
          </div>
        )}
        <div className="absolute bottom-5 left-5 z-10 flex items-center gap-3 text-xs text-zinc-500">
          <span className="size-3 rounded-full border border-zinc-400" />
          <span>100%</span>
        </div>
      </section>

      <aside
        className="relative flex h-full shrink-0 flex-col border-l border-zinc-200 bg-white"
        style={{ width: panelWidth }}
      >
        <div
          aria-label="调整对话面板宽度"
          className="absolute -left-1 top-0 h-full w-2 cursor-col-resize"
          onPointerDown={startResize}
          role="separator"
        />
        <header className="flex h-12 items-center justify-between border-b border-zinc-100 px-4">
          <h2 className="text-sm font-semibold">新对话</h2>
          <div className="flex items-center gap-1 text-zinc-400">
            <PanelRightClose className="size-4" />
          </div>
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4">
          {jobs.length === 0 ? (
            <div className="flex h-full items-center justify-center text-sm font-semibold">
              开始创作
            </div>
          ) : (
            <div className="space-y-3">
              {jobs.map((job) => (
                <div
                  className="rounded-lg border border-zinc-200 bg-zinc-50 p-3"
                  key={job.id}
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-2">
                      <ImageModelIcon modelId={job.modelId} size={18} />
                      <span className="truncate text-sm font-medium">
                        {IMAGE_GENERATION_MODELS[job.modelId].name}
                      </span>
                    </div>
                    <span
                      className={cn(
                        "rounded-full px-2 py-0.5 text-xs",
                        job.status === "failed"
                          ? "bg-red-50 text-red-600"
                          : "bg-emerald-50 text-emerald-700",
                      )}
                    >
                      {job.status === "failed" ? "失败" : "已提交"}
                    </span>
                  </div>
                  <p className="mt-2 line-clamp-3 text-sm leading-5 text-zinc-600">
                    {job.prompt}
                  </p>
                  {(job.errorMessage || job.providerTaskId) && (
                    <p className="mt-2 truncate text-xs text-zinc-400">
                      {job.errorMessage ?? job.providerTaskId}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="relative border-t border-zinc-100 p-4">
          {configOpen && (
            <ModelConfigCard
              configs={configs}
              modelId={modelId}
              onClose={() => setConfigOpen(false)}
              updateGptConfig={updateGptConfig}
              updateNanoConfig={updateNanoConfig}
            />
          )}
          <div className="rounded-[20px] border border-zinc-200 bg-white p-3 shadow-[0_8px_22px_rgba(15,23,42,0.08)]">
            {previews.length > 0 && (
              <div className="mb-3 flex gap-2 overflow-x-auto pb-1">
                {previews.map((preview) => (
                  <div
                    className="group relative size-14 shrink-0 overflow-hidden rounded-lg border border-zinc-200"
                    key={`${preview.file.name}-${preview.file.lastModified}`}
                  >
                    <img
                      alt={preview.file.name}
                      className="h-full w-full object-cover"
                      src={preview.url}
                    />
                    <button
                      aria-label="移除参考图"
                      className="absolute right-1 top-1 hidden size-5 items-center justify-center rounded-full bg-white/90 text-zinc-700 shadow-sm group-hover:flex"
                      onClick={() => removeFile(preview.file)}
                      type="button"
                    >
                      <X className="size-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}
            <textarea
              className="min-h-20 w-full resize-none bg-transparent text-sm outline-none placeholder:text-zinc-400"
              onChange={(event) => setPrompt(event.target.value)}
              placeholder="今天我们要创作什么"
              value={prompt}
            />
            <input
              accept={SUPPORTED_REFERENCE_IMAGE_TYPES.join(",")}
              className="hidden"
              multiple
              onChange={addFiles}
              ref={fileInputRef}
              type="file"
            />
            <div className="flex items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-1">
                <Button
                  className="h-8 rounded-full px-2 text-xs"
                  onClick={() => fileInputRef.current?.click()}
                  size="sm"
                  type="button"
                  variant="ghost"
                >
                  <Plus className="size-4" />
                  <ImageIcon className="size-4" />
                </Button>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button
                      className="h-8 rounded-full px-2 text-xs"
                      size="sm"
                      type="button"
                      variant="ghost"
                    >
                      <ImageModelIcon modelId={modelId} size={16} />
                      {currentModel.name}
                      <ChevronDown className="size-3.5" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="start">
                    {IMAGE_GENERATION_MODEL_OPTIONS.map((model) => (
                      <DropdownMenuItem
                        key={model.id}
                        onSelect={() => {
                          setModelId(model.id);
                          setAttachedFiles((current) =>
                            current.slice(0, MODEL_REFERENCE_LIMITS[model.id]),
                          );
                        }}
                      >
                        <ImageModelIcon modelId={model.id} size={18} />
                        {model.name}
                      </DropdownMenuItem>
                    ))}
                  </DropdownMenuContent>
                </DropdownMenu>
                <button
                  className="inline-flex h-8 min-w-0 items-center gap-1 rounded-full px-2 text-xs text-zinc-700 hover:bg-zinc-100"
                  onClick={() => setConfigOpen((open) => !open)}
                  type="button"
                >
                  <span className="truncate">{configSummary}</span>
                  <Settings2 className="size-3.5 shrink-0" />
                </button>
              </div>
              <button
                aria-label="提交生成"
                className="inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-zinc-100 text-zinc-500 transition-colors hover:bg-zinc-950 hover:text-white disabled:cursor-not-allowed disabled:opacity-50"
                disabled={submitting || !prompt.trim()}
                onClick={submitGeneration}
                type="button"
              >
                {submitting ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <ArrowUp className="size-5" />
                )}
              </button>
            </div>
          </div>
          <div className="mt-2 min-h-5 text-xs text-red-500">{error}</div>
        </div>
      </aside>
    </main>
  );
}

type ModelConfigCardProps = {
  configs: ImageGenerationConfigs;
  modelId: ImageGenerationModelId;
  onClose: () => void;
  updateGptConfig: (updates: Partial<ImageGenerationConfigs["gpt-image2"]>) => void;
  updateNanoConfig: (
    updates: Partial<ImageGenerationConfigs["nano-banana"]>,
  ) => void;
};

function ModelConfigCard({
  configs,
  modelId,
  onClose,
  updateGptConfig,
  updateNanoConfig,
}: ModelConfigCardProps) {
  return (
    <div className="absolute bottom-[118px] right-4 z-20 w-72 rounded-lg border border-zinc-200 bg-white p-3 shadow-xl">
      <div className="mb-3 flex items-center justify-between">
        <div className="text-sm font-medium">
          {IMAGE_GENERATION_MODELS[modelId].name}
        </div>
        <button
          aria-label="关闭配置"
          className="inline-flex size-7 items-center justify-center rounded-full text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700"
          onClick={onClose}
          type="button"
        >
          <X className="size-4" />
        </button>
      </div>

      {modelId === "nano-banana" ? (
        <NanoBananaConfigPanel
          config={configs["nano-banana"]}
          updateConfig={updateNanoConfig}
        />
      ) : (
        <GptImage2ConfigPanel
          config={configs["gpt-image2"]}
          updateConfig={updateGptConfig}
        />
      )}
    </div>
  );
}

function NanoBananaConfigPanel({
  config,
  updateConfig,
}: {
  config: ImageGenerationConfigs["nano-banana"];
  updateConfig: (updates: Partial<ImageGenerationConfigs["nano-banana"]>) => void;
}) {
  return (
    <div className="space-y-4">
      <OptionSection label="分辨率">
        <SegmentedOptions
          options={IMAGE_RESOLUTIONS}
          value={config.resolution}
          onChange={(resolution) =>
            updateConfig({ resolution: resolution as ImageResolution })
          }
        />
      </OptionSection>
      <OptionSection label="画面比例">
        <RatioGrid
          options={NANO_BANANA_ASPECT_RATIOS}
          value={config.aspectRatio}
          onChange={(aspectRatio) =>
            updateConfig({ aspectRatio: aspectRatio as NanoBananaAspectRatio })
          }
        />
      </OptionSection>
      <OptionSection label="输出格式">
        <SegmentedOptions
          options={OUTPUT_FORMATS}
          value={config.outputFormat}
          onChange={(outputFormat) =>
            updateConfig({ outputFormat: outputFormat as OutputFormat })
          }
        />
      </OptionSection>
    </div>
  );
}

function GptImage2ConfigPanel({
  config,
  updateConfig,
}: {
  config: ImageGenerationConfigs["gpt-image2"];
  updateConfig: (updates: Partial<ImageGenerationConfigs["gpt-image2"]>) => void;
}) {
  return (
    <div className="space-y-4">
      <OptionSection label="分辨率">
        <div className="grid grid-cols-3 gap-2">
          {IMAGE_RESOLUTIONS.map((resolution) => {
            const disabled = !isGptImage2ResolutionAllowed(
              config.aspectRatio,
              resolution,
            );

            return (
              <button
                className={cn(
                  "h-9 rounded-lg border text-sm transition-colors",
                  config.resolution === resolution
                    ? "border-zinc-300 bg-zinc-200 text-zinc-950"
                    : "border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50",
                  disabled && "cursor-not-allowed opacity-40 hover:bg-white",
                )}
                disabled={disabled}
                key={resolution}
                onClick={() => updateConfig({ resolution })}
                type="button"
              >
                {resolution}
              </button>
            );
          })}
        </div>
      </OptionSection>
      <OptionSection label="画面比例">
        <RatioGrid
          options={GPT_IMAGE2_ASPECT_RATIOS}
          value={config.aspectRatio}
          onChange={(aspectRatio) =>
            updateConfig({ aspectRatio: aspectRatio as GptImage2AspectRatio })
          }
        />
      </OptionSection>
    </div>
  );
}

function OptionSection({
  children,
  label,
}: {
  children: React.ReactNode;
  label: string;
}) {
  return (
    <section>
      <div className="mb-2 text-xs font-medium text-zinc-600">{label}</div>
      {children}
    </section>
  );
}

function SegmentedOptions({
  onChange,
  options,
  value,
}: {
  onChange: (value: string) => void;
  options: readonly string[];
  value: string;
}) {
  return (
    <div className="grid grid-cols-3 gap-2">
      {options.map((option) => (
        <button
          className={cn(
            "h-9 rounded-lg border text-sm transition-colors",
            value === option
              ? "border-zinc-300 bg-zinc-200 text-zinc-950"
              : "border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50",
          )}
          key={option}
          onClick={() => onChange(option)}
          type="button"
        >
          {option}
        </button>
      ))}
    </div>
  );
}

function RatioGrid({
  onChange,
  options,
  value,
}: {
  onChange: (value: string) => void;
  options: readonly string[];
  value: string;
}) {
  return (
    <div className="grid grid-cols-4 gap-2">
      {options.map((option) => (
        <button
          className={cn(
            "flex h-14 flex-col items-center justify-center gap-1 rounded-lg border text-xs transition-colors",
            value === option
              ? "border-zinc-300 bg-zinc-200 text-zinc-950"
              : "border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50",
          )}
          key={option}
          onClick={() => onChange(option)}
          type="button"
        >
          <RatioGlyph ratio={option} />
          <span>{option}</span>
        </button>
      ))}
    </div>
  );
}

function RatioGlyph({ ratio }: { ratio: string }) {
  if (ratio === "auto") {
    return <span className="text-[10px] uppercase text-zinc-400">auto</span>;
  }

  const [width, height] = ratio.split(":").map(Number);
  const isWide = width >= height;
  const normalizedWidth = isWide ? 18 : Math.max(7, (width / height) * 18);
  const normalizedHeight = isWide ? Math.max(7, (height / width) * 18) : 18;

  return (
    <span
      className="rounded-[3px] border border-current"
      style={{
        height: normalizedHeight,
        width: normalizedWidth,
      }}
    />
  );
}
