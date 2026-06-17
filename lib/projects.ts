import { redirect } from "next/navigation";
import { connection } from "next/server";

import { createClient } from "@/lib/supabase/server";

export type ProjectSummary = {
  createdAt: string;
  id: string;
  initialPrompt: string | null;
  thumbnailUrl: string | null;
  title: string;
  updatedAt: string;
};

export type ProjectAsset = {
  createdAt: string;
  fileName: string;
  id: string;
  kind: "reference" | "generated" | "thumbnail";
  mimeType: string;
  publicUrl: string;
  sizeBytes: number;
  storagePath: string;
};

export type GenerationJob = {
  createdAt: string;
  errorMessage: string | null;
  id: string;
  modelId: "gpt-image2" | "nano-banana";
  prompt: string;
  providerTaskId: string | null;
  status: "draft" | "submitted" | "succeeded" | "failed" | "canceled";
  updatedAt: string;
};

export type ProjectDetails = ProjectSummary & {
  assets: ProjectAsset[];
  canvasEdges: unknown[];
  canvasNodes: unknown[];
  generationJobs: GenerationJob[];
};

type Claims = {
  email?: string;
  sub?: string;
};

export function deriveProjectTitle(prompt?: string | null) {
  const title = prompt?.trim().replace(/\s+/g, " ");

  if (!title) {
    return "Untitled";
  }

  return title.length > 28 ? `${title.slice(0, 28)}...` : title;
}

export async function requireCurrentUser() {
  await connection();

  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();
  const claims = data?.claims as Claims | undefined;

  if (error || !claims?.sub) {
    redirect("/auth/login");
  }

  return {
    claims,
    supabase,
    userId: claims.sub,
  };
}

export async function listProjects(limit?: number) {
  const { supabase } = await requireCurrentUser();
  let query = supabase
    .from("projects")
    .select("id,title,initial_prompt,thumbnail_url,created_at,updated_at")
    .order("updated_at", { ascending: false });

  if (limit) {
    query = query.limit(limit);
  }

  const { data, error } = await query;

  if (error) {
    throw new Error(error.message);
  }

  return (data ?? []).map((project) => ({
    createdAt: project.created_at,
    id: project.id,
    initialPrompt: project.initial_prompt,
    thumbnailUrl: project.thumbnail_url,
    title: project.title,
    updatedAt: project.updated_at,
  })) satisfies ProjectSummary[];
}

export async function getProjectDetails(projectId: string) {
  const { supabase } = await requireCurrentUser();

  const { data: project, error: projectError } = await supabase
    .from("projects")
    .select(
      "id,title,initial_prompt,thumbnail_url,canvas_nodes,canvas_edges,created_at,updated_at",
    )
    .eq("id", projectId)
    .single();

  if (projectError || !project) {
    return null;
  }

  const [{ data: assets, error: assetsError }, { data: jobs, error: jobsError }] =
    await Promise.all([
      supabase
        .from("project_assets")
        .select(
          "id,kind,storage_path,public_url,file_name,mime_type,size_bytes,created_at",
        )
        .eq("project_id", projectId)
        .order("created_at", { ascending: false }),
      supabase
        .from("generation_jobs")
        .select(
          "id,model_id,provider_task_id,status,prompt,error_message,created_at,updated_at",
        )
        .eq("project_id", projectId)
        .order("created_at", { ascending: false }),
    ]);

  if (assetsError) {
    throw new Error(assetsError.message);
  }

  if (jobsError) {
    throw new Error(jobsError.message);
  }

  return {
    assets: (assets ?? []).map((asset) => ({
      createdAt: asset.created_at,
      fileName: asset.file_name,
      id: asset.id,
      kind: asset.kind as ProjectAsset["kind"],
      mimeType: asset.mime_type,
      publicUrl: asset.public_url,
      sizeBytes: Number(asset.size_bytes ?? 0),
      storagePath: asset.storage_path,
    })),
    canvasEdges: Array.isArray(project.canvas_edges) ? project.canvas_edges : [],
    canvasNodes: Array.isArray(project.canvas_nodes) ? project.canvas_nodes : [],
    createdAt: project.created_at,
    generationJobs: (jobs ?? []).map((job) => ({
      createdAt: job.created_at,
      errorMessage: job.error_message,
      id: job.id,
      modelId: job.model_id as GenerationJob["modelId"],
      prompt: job.prompt,
      providerTaskId: job.provider_task_id,
      status: job.status as GenerationJob["status"],
      updatedAt: job.updated_at,
    })),
    id: project.id,
    initialPrompt: project.initial_prompt,
    thumbnailUrl: project.thumbnail_url,
    title: project.title,
    updatedAt: project.updated_at,
  } satisfies ProjectDetails;
}
