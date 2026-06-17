import { ImageModelIcon } from "@/components/generation/image-model-icon";
import { cn } from "@/lib/utils";
import {
  IMAGE_GENERATION_MODELS,
  type ImageGenerationModelId,
} from "@/lib/image-generation-models";

type ImageModelOptionProps = {
  className?: string;
  modelId: ImageGenerationModelId;
  selected?: boolean;
};

export function ImageModelOption({
  className,
  modelId,
  selected = false,
}: ImageModelOptionProps) {
  const model = IMAGE_GENERATION_MODELS[modelId];

  return (
    <div
      className={cn(
        "flex items-center gap-3 rounded-lg border bg-card px-3 py-2 text-card-foreground",
        selected ? "border-foreground" : "border-border",
        className,
      )}
      data-selected={selected}
    >
      <ImageModelIcon modelId={model.id} size={28} />
      <div className="min-w-0">
        <div className="truncate text-sm font-medium">{model.name}</div>
        <div className="truncate text-xs text-muted-foreground">
          {model.provider}
        </div>
      </div>
    </div>
  );
}
