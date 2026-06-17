import { NextResponse } from "next/server";

import { getRouteContext } from "@/lib/api-auth";
import {
  MAX_REFERENCE_IMAGE_SIZE_BYTES,
  PROJECT_ASSETS_BUCKET,
  SUPPORTED_REFERENCE_IMAGE_TYPES,
} from "@/lib/project-constants";

type RouteParams = {
  params: Promise<{
    projectId: string;
  }>;
};

function toAssetResponse(asset: {
  created_at: string;
  file_name: string;
  id: string;
  kind: "reference" | "generated" | "thumbnail";
  mime_type: string;
  public_url: string;
  size_bytes: number;
  storage_path: string;
}) {
  return {
    createdAt: asset.created_at,
    fileName: asset.file_name,
    id: asset.id,
    kind: asset.kind,
    mimeType: asset.mime_type,
    publicUrl: asset.public_url,
    sizeBytes: Number(asset.size_bytes ?? 0),
    storagePath: asset.storage_path,
  };
}

export async function GET(_request: Request, { params }: RouteParams) {
  const context = await getRouteContext();

  if (context.error) {
    return NextResponse.json({ error: context.error }, { status: context.status });
  }

  const { projectId } = await params;
  const { data, error } = await context.supabase
    .from("project_assets")
    .select(
      "id,kind,storage_path,public_url,file_name,mime_type,size_bytes,created_at",
    )
    .eq("project_id", projectId)
    .order("created_at", { ascending: false });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ assets: (data ?? []).map(toAssetResponse) });
}

export async function POST(request: Request, { params }: RouteParams) {
  const context = await getRouteContext();

  if (context.error) {
    return NextResponse.json({ error: context.error }, { status: context.status });
  }

  const { projectId } = await params;
  const body = (await request.json().catch(() => ({}))) as {
    fileName?: string;
    mimeType?: string;
    sizeBytes?: number;
    storagePath?: string;
  };

  if (!body.storagePath || !body.fileName || !body.mimeType) {
    return NextResponse.json({ error: "素材信息不完整" }, { status: 400 });
  }

  if (
    !SUPPORTED_REFERENCE_IMAGE_TYPES.includes(
      body.mimeType as (typeof SUPPORTED_REFERENCE_IMAGE_TYPES)[number],
    )
  ) {
    return NextResponse.json({ error: "图片格式不支持" }, { status: 400 });
  }

  if ((body.sizeBytes ?? 0) > MAX_REFERENCE_IMAGE_SIZE_BYTES) {
    return NextResponse.json({ error: "单张参考图不能超过 30MB" }, { status: 400 });
  }

  const expectedPrefix = `${context.userId}/${projectId}/`;

  if (!body.storagePath.startsWith(expectedPrefix)) {
    return NextResponse.json({ error: "素材路径无效" }, { status: 400 });
  }

  const { data: project, error: projectError } = await context.supabase
    .from("projects")
    .select("id,thumbnail_url")
    .eq("id", projectId)
    .single();

  if (projectError || !project) {
    return NextResponse.json({ error: "项目不存在" }, { status: 404 });
  }

  const { data: publicUrlData } = context.supabase.storage
    .from(PROJECT_ASSETS_BUCKET)
    .getPublicUrl(body.storagePath);

  const { data, error } = await context.supabase
    .from("project_assets")
    .insert({
      file_name: body.fileName,
      kind: "reference",
      mime_type: body.mimeType,
      project_id: projectId,
      public_url: publicUrlData.publicUrl,
      size_bytes: body.sizeBytes ?? 0,
      storage_path: body.storagePath,
      user_id: context.userId,
    })
    .select(
      "id,kind,storage_path,public_url,file_name,mime_type,size_bytes,created_at",
    )
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  if (!project.thumbnail_url) {
    await context.supabase
      .from("projects")
      .update({ thumbnail_url: publicUrlData.publicUrl })
      .eq("id", projectId);
  }

  return NextResponse.json({ asset: toAssetResponse(data) }, { status: 201 });
}
