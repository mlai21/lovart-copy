import { NextResponse } from "next/server";

import { getRouteContext } from "@/lib/api-auth";
import { deriveProjectTitle } from "@/lib/projects";

type RouteParams = {
  params: Promise<{
    projectId: string;
  }>;
};

export async function GET(_request: Request, { params }: RouteParams) {
  const context = await getRouteContext();

  if (context.error) {
    return NextResponse.json({ error: context.error }, { status: context.status });
  }

  const { projectId } = await params;
  const { data, error } = await context.supabase
    .from("projects")
    .select(
      "id,title,initial_prompt,thumbnail_url,canvas_nodes,canvas_edges,created_at,updated_at",
    )
    .eq("id", projectId)
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 404 });
  }

  return NextResponse.json({ project: data });
}

export async function PATCH(request: Request, { params }: RouteParams) {
  const context = await getRouteContext();

  if (context.error) {
    return NextResponse.json({ error: context.error }, { status: context.status });
  }

  const { projectId } = await params;
  const body = (await request.json().catch(() => ({}))) as {
    canvasEdges?: unknown[];
    canvasNodes?: unknown[];
    title?: string;
  };

  const updates: Record<string, unknown> = {};

  if (typeof body.title === "string") {
    updates.title = deriveProjectTitle(body.title);
  }

  if (Array.isArray(body.canvasNodes)) {
    updates.canvas_nodes = body.canvasNodes;
  }

  if (Array.isArray(body.canvasEdges)) {
    updates.canvas_edges = body.canvasEdges;
  }

  if (Object.keys(updates).length === 0) {
    return NextResponse.json({ error: "没有可更新的内容" }, { status: 400 });
  }

  const { data, error } = await context.supabase
    .from("projects")
    .update(updates)
    .eq("id", projectId)
    .select("id,title,updated_at")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ project: data });
}
