"use client";

import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { useState } from "react";

import { cn } from "@/lib/utils";

type NewProjectCardProps = {
  className?: string;
};

export function NewProjectCard({ className }: NewProjectCardProps) {
  const router = useRouter();
  const [isCreating, setIsCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function createProject() {
    setIsCreating(true);
    setError(null);

    const response = await fetch("/api/projects", {
      body: JSON.stringify({ prompt: "" }),
      headers: {
        "Content-Type": "application/json",
      },
      method: "POST",
    });
    const payload = (await response.json()) as {
      error?: string;
      project?: {
        id: string;
      };
    };

    if (!response.ok || !payload.project) {
      setError(payload.error ?? "创建项目失败");
      setIsCreating(false);
      return;
    }

    router.push(`/canvas?projectId=${payload.project.id}`);
  }

  return (
    <button
      className={cn("block w-full min-w-0 text-left", className)}
      disabled={isCreating}
      onClick={createProject}
      type="button"
    >
      <div className="flex aspect-[16/9] items-center justify-center rounded-lg border border-dashed border-zinc-300 bg-zinc-50 text-zinc-400 transition-colors hover:border-zinc-400 hover:bg-zinc-100 disabled:opacity-60">
        <Plus className="size-7" strokeWidth={1.8} />
      </div>
      <div className="mt-3 text-base font-medium text-zinc-950">
        {isCreating ? "创建中" : "新建项目"}
      </div>
      {error && <div className="mt-1 text-sm text-red-500">{error}</div>}
    </button>
  );
}
