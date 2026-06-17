"use client";

import NanoBananaIcon from "@lobehub/icons/es/NanoBanana/components/Color";
import OpenAIIcon from "@lobehub/icons/es/OpenAI/components/Mono";

import { cn } from "@/lib/utils";
import type { ImageGenerationModelId } from "@/lib/image-generation-models";

type ImageModelIconProps = {
  className?: string;
  modelId: ImageGenerationModelId;
  size?: number;
};

export function ImageModelIcon({
  className,
  modelId,
  size = 24,
}: ImageModelIconProps) {
  return (
    <span
      aria-hidden="true"
      className={cn("inline-flex shrink-0 items-center justify-center", className)}
      style={{ height: size, width: size }}
    >
      {modelId === "gpt-image2" ? (
        <OpenAIIcon size={size} />
      ) : (
        <NanoBananaIcon size={size} />
      )}
    </span>
  );
}
