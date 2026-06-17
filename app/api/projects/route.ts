import { NextResponse } from "next/server";

import { getRouteContext } from "@/lib/api-auth";
import { deriveProjectTitle } from "@/lib/projects";

export async function GET() {
  const context = await getRouteContext();

  if (context.error) {
    return NextResponse.json({ error: context.error }, { status: context.status });
  }

  const { data, error } = await context.supabase
    .from("projects")
    .select("id,title,initial_prompt,thumbnail_url,created_at,updated_at")
    .order("updated_at", { ascending: false });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ projects: data ?? [] });
}

export async function POST(request: Request) {
  const context = await getRouteContext();

  if (context.error) {
    return NextResponse.json({ error: context.error }, { status: context.status });
  }

  const body = (await request.json().catch(() => ({}))) as {
    prompt?: string;
    title?: string;
  };
  const prompt = body.prompt?.trim() || null;
  const title = body.title?.trim() || deriveProjectTitle(prompt);

  const { data, error } = await context.supabase
    .from("projects")
    .insert({
      initial_prompt: prompt,
      title,
      user_id: context.userId,
    })
    .select("id,title,initial_prompt,thumbnail_url,created_at,updated_at")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ project: data }, { status: 201 });
}
