/* eslint-disable @next/next/no-img-element */

import Link from "next/link";

import type { ProjectSummary } from "@/lib/projects";
import { cn } from "@/lib/utils";

type ProjectCardProps = {
  className?: string;
  project: ProjectSummary;
};

function formatProjectDate(value: string) {
  return new Intl.DateTimeFormat("en-US", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date(value));
}

export function ProjectCard({ className, project }: ProjectCardProps) {
  return (
    <Link
      className={cn("group block min-w-0", className)}
      href={`/canvas?projectId=${project.id}`}
    >
      <div className="aspect-[16/9] overflow-hidden rounded-lg border border-zinc-200 bg-zinc-100 transition-colors group-hover:border-zinc-300">
        {project.thumbnailUrl ? (
          <img
            alt={project.title}
            className="h-full w-full object-cover"
            src={project.thumbnailUrl}
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-zinc-100 text-zinc-300">
            <span className="h-10 w-10 rounded-full bg-white/70 shadow-inner" />
          </div>
        )}
      </div>
      <div className="mt-3 min-w-0">
        <div className="truncate text-base font-medium text-zinc-950">
          {project.title}
        </div>
        <div className="mt-1 text-sm text-zinc-500">
          更新于 {formatProjectDate(project.updatedAt)}
        </div>
      </div>
    </Link>
  );
}
