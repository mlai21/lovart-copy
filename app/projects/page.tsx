import { SlidersHorizontal } from "lucide-react";
import { Suspense } from "react";

import { NewProjectCard } from "@/components/projects/new-project-card";
import { ProjectCard } from "@/components/projects/project-card";
import { listProjects } from "@/lib/projects";

export default function ProjectsPage() {
  return (
    <Suspense
      fallback={<div className="min-h-screen bg-white text-zinc-950" />}
    >
      <ProjectsPageContent />
    </Suspense>
  );
}

async function ProjectsPageContent() {
  const projects = await listProjects();

  return (
    <main className="min-h-screen bg-white px-6 py-10 text-zinc-950 md:px-10">
      <div className="mx-auto max-w-[1800px]">
        <header className="mb-10 flex items-center gap-4">
          <h1 className="text-4xl font-semibold tracking-normal">项目</h1>
          <button
            aria-label="项目视图设置"
            className="inline-flex size-9 items-center justify-center rounded-full text-zinc-500 hover:bg-zinc-100"
            type="button"
          >
            <SlidersHorizontal className="size-5" />
          </button>
        </header>

        <div className="grid gap-x-5 gap-y-11 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5">
          <NewProjectCard />
          {projects.map((project) => (
            <ProjectCard key={project.id} project={project} />
          ))}
        </div>
      </div>
    </main>
  );
}
