import { redirect } from "next/navigation";
import { Suspense } from "react";

import { CanvasWorkspace } from "@/components/canvas/canvas-workspace";
import { getProjectDetails } from "@/lib/projects";

type CanvasPageProps = {
  searchParams: Promise<{
    projectId?: string;
  }>;
};

export default function CanvasPage({ searchParams }: CanvasPageProps) {
  return (
    <Suspense
      fallback={<div className="h-screen w-full bg-zinc-50 text-zinc-400" />}
    >
      <CanvasPageContent searchParams={searchParams} />
    </Suspense>
  );
}

async function CanvasPageContent({ searchParams }: CanvasPageProps) {
  const { projectId } = await searchParams;

  if (!projectId) {
    redirect("/protected");
  }

  const project = await getProjectDetails(projectId);

  if (!project) {
    redirect("/projects");
  }

  return <CanvasWorkspace project={project} />;
}
