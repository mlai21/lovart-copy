"use client";

import { createClient } from "@/lib/supabase/client";
import {
  MAX_REFERENCE_IMAGE_SIZE_BYTES,
  PROJECT_ASSETS_BUCKET,
  SUPPORTED_REFERENCE_IMAGE_TYPES,
} from "@/lib/project-constants";
import type { ProjectAsset } from "@/lib/projects";

type UploadResult = {
  asset: ProjectAsset;
  file: File;
};

function assertReferenceFile(file: File) {
  if (
    !SUPPORTED_REFERENCE_IMAGE_TYPES.includes(
      file.type as (typeof SUPPORTED_REFERENCE_IMAGE_TYPES)[number],
    )
  ) {
    throw new Error("仅支持 JPG、PNG 或 WEBP 图片");
  }

  if (file.size > MAX_REFERENCE_IMAGE_SIZE_BYTES) {
    throw new Error("单张参考图不能超过 30MB");
  }
}

function sanitizeFileName(fileName: string) {
  return fileName.replace(/[^\w.-]+/g, "-").replace(/^-+|-+$/g, "");
}

export async function uploadProjectReferenceImages(
  projectId: string,
  files: File[],
) {
  if (files.length === 0) {
    return [];
  }

  const supabase = createClient();
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    throw new Error("请先登录");
  }

  const uploaded: UploadResult[] = [];

  for (const file of files) {
    assertReferenceFile(file);

    const fileName = sanitizeFileName(file.name) || "reference-image";
    const storagePath = `${user.id}/${projectId}/${crypto.randomUUID()}-${fileName}`;
    const { error: uploadError } = await supabase.storage
      .from(PROJECT_ASSETS_BUCKET)
      .upload(storagePath, file, {
        cacheControl: "3600",
        contentType: file.type,
        upsert: false,
      });

    if (uploadError) {
      throw new Error(uploadError.message);
    }

    const response = await fetch(`/api/projects/${projectId}/assets`, {
      body: JSON.stringify({
        fileName: file.name,
        mimeType: file.type,
        sizeBytes: file.size,
        storagePath,
      }),
      headers: {
        "Content-Type": "application/json",
      },
      method: "POST",
    });

    const payload = (await response.json()) as {
      asset?: ProjectAsset;
      error?: string;
    };

    if (!response.ok || !payload.asset) {
      throw new Error(payload.error ?? "素材登记失败");
    }

    uploaded.push({ asset: payload.asset, file });
  }

  return uploaded;
}
