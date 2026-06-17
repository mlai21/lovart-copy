import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { Suspense } from "react";

import { LovartLogo } from "@/components/lovart-logo";
import { ProjectEntry } from "@/components/protected/project-entry";
import { NewProjectCard } from "@/components/projects/new-project-card";
import { ProjectCard } from "@/components/projects/project-card";
import { listProjects } from "@/lib/projects";

export default function ProtectedPage() {
  return (
    <Suspense
      fallback={<div className="min-h-screen bg-white text-zinc-950" />}
    >
      <ProtectedPageContent />
    </Suspense>
  );
}

async function ProtectedPageContent() {
  const recentProjects = await listProjects(4);

  return (
    <main className="min-h-screen bg-white px-6 py-10 text-zinc-950 md:px-10">
      <section className="mx-auto flex min-h-[62vh] max-w-4xl flex-col items-center justify-center pt-12 text-center">
        <LovartLogo className="justify-center" />
        <h1 className="mt-4 text-4xl font-semibold tracking-normal">
          让设计更简单
        </h1>
        <p className="mt-3 text-lg text-zinc-400">
          懂你的设计代理，帮你搞定一切
        </p>
        <ProjectEntry className="mt-8 max-w-3xl" />
      </section>

      <section className="mx-auto max-w-[1800px] pb-16">
        <div className="mb-6 flex items-center justify-between">
          <h2 className="text-xl font-semibold tracking-normal">最近项目</h2>
          <Link
            className="inline-flex items-center gap-1 text-base text-zinc-400 hover:text-zinc-900"
            href="/projects"
          >
            查看全部
            <ChevronRight className="size-4" />
          </Link>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
          <NewProjectCard />
          {recentProjects.map((project) => (
            <ProjectCard key={project.id} project={project} />
          ))}
        </div>
      </section>
    </main>
  );
}
