"use client";

/* eslint-disable @next/next/no-img-element */

import { useRouter } from "next/navigation";
import { ArrowUp, Plus, X } from "lucide-react";
import { ChangeEvent, useEffect, useMemo, useRef, useState } from "react";

import { uploadProjectReferenceImages } from "@/lib/client-project-assets";
import {
  MAX_REFERENCE_IMAGE_SIZE_BYTES,
  SUPPORTED_REFERENCE_IMAGE_TYPES,
} from "@/lib/project-constants";
import { cn } from "@/lib/utils";

type ProjectEntryProps = {
  className?: string;
  placeholder?: string;
};

export function ProjectEntry({ className, placeholder }: ProjectEntryProps) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [files, setFiles] = useState<File[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [prompt, setPrompt] = useState("");
  const [error, setError] = useState<string | null>(null);

  const previews = useMemo(
    () =>
      files.map((file) => ({
        file,
        url: URL.createObjectURL(file),
      })),
    [files],
  );

  useEffect(() => {
    return () => {
      previews.forEach((preview) => URL.revokeObjectURL(preview.url));
    };
  }, [previews]);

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

    setFiles((current) => [...current, ...selectedFiles].slice(0, 16));
    event.target.value = "";
  }

  function removeFile(fileToRemove: File) {
    setFiles((current) => current.filter((file) => file !== fileToRemove));
  }

  async function submitProject() {
    if (!prompt.trim() && files.length === 0) {
      return;
    }

    setIsSubmitting(true);
    setError(null);

    const response = await fetch("/api/projects", {
      body: JSON.stringify({ prompt }),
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
      setIsSubmitting(false);
      return;
    }

    try {
      await uploadProjectReferenceImages(payload.project.id, files);
      router.push(`/canvas?projectId=${payload.project.id}`);
    } catch (uploadError) {
      setError(
        uploadError instanceof Error ? uploadError.message : "参考图上传失败",
      );
      setIsSubmitting(false);
    }
  }

  return (
    <div className={cn("w-full", className)}>
      <div className="rounded-[28px] border border-zinc-200 bg-white px-4 py-4 shadow-[0_8px_22px_rgba(15,23,42,0.08)]">
        {previews.length > 0 && (
          <div className="mb-3 flex gap-2 overflow-x-auto pb-1">
            {previews.map((preview) => (
              <div
                className="group relative size-16 shrink-0 overflow-hidden rounded-lg border border-zinc-200 bg-zinc-100"
                key={`${preview.file.name}-${preview.file.lastModified}`}
              >
                <img
                  alt={preview.file.name}
                  className="h-full w-full object-cover"
                  src={preview.url}
                />
                <button
                  aria-label="移除参考图"
                  className="absolute right-1 top-1 hidden size-6 items-center justify-center rounded-full bg-white/90 text-zinc-700 shadow-sm group-hover:flex"
                  onClick={() => removeFile(preview.file)}
                  type="button"
                >
                  <X className="size-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}
        <textarea
          className="min-h-20 w-full resize-none bg-transparent px-1 text-base text-zinc-900 outline-none placeholder:text-zinc-300"
          onChange={(event) => setPrompt(event.target.value)}
          onKeyDown={(event) => {
            if ((event.metaKey || event.ctrlKey) && event.key === "Enter") {
              void submitProject();
            }
          }}
          placeholder={
            placeholder ?? "让 Lovart 创建一个温馨的咖啡厅风格菜单海报"
          }
          value={prompt}
        />
        <div className="flex items-center justify-between">
          <input
            accept={SUPPORTED_REFERENCE_IMAGE_TYPES.join(",")}
            className="hidden"
            multiple
            onChange={addFiles}
            ref={inputRef}
            type="file"
          />
          <button
            aria-label="上传参考图"
            className="inline-flex size-9 items-center justify-center rounded-full text-zinc-600 hover:bg-zinc-100"
            onClick={() => inputRef.current?.click()}
            type="button"
          >
            <Plus className="size-5" strokeWidth={1.8} />
          </button>
          <button
            aria-label="创建项目"
            className="inline-flex size-9 items-center justify-center rounded-full bg-zinc-100 text-zinc-500 transition-colors hover:bg-zinc-900 hover:text-white disabled:cursor-not-allowed disabled:opacity-50"
            disabled={isSubmitting || (!prompt.trim() && files.length === 0)}
            onClick={submitProject}
            type="button"
          >
            <ArrowUp className="size-5" strokeWidth={2} />
          </button>
        </div>
      </div>
      {error && <div className="mt-3 text-sm text-red-500">{error}</div>}
      {isSubmitting && (
        <div className="mt-3 text-sm text-zinc-400">正在进入画布...</div>
      )}
    </div>
  );
}
