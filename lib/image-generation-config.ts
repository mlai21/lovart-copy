import type { ImageGenerationModelId } from "@/lib/image-generation-models";

export const IMAGE_RESOLUTIONS = ["1K", "2K", "4K"] as const;
export type ImageResolution = (typeof IMAGE_RESOLUTIONS)[number];

export const NANO_BANANA_ASPECT_RATIOS = [
  "auto",
  "8:1",
  "4:1",
  "21:9",
  "16:9",
  "3:2",
  "4:3",
  "5:4",
  "1:1",
  "4:5",
  "3:4",
  "2:3",
  "9:16",
  "1:4",
  "1:8",
] as const;

export type NanoBananaAspectRatio =
  (typeof NANO_BANANA_ASPECT_RATIOS)[number];

export const GPT_IMAGE2_ASPECT_RATIOS = [
  "auto",
  "1:1",
  "3:2",
  "2:3",
  "4:3",
  "3:4",
  "5:4",
  "4:5",
  "16:9",
  "9:16",
  "2:1",
  "1:2",
  "3:1",
  "1:3",
  "21:9",
  "9:21",
] as const;

export type GptImage2AspectRatio = (typeof GPT_IMAGE2_ASPECT_RATIOS)[number];

export const OUTPUT_FORMATS = ["jpg", "png"] as const;
export type OutputFormat = (typeof OUTPUT_FORMATS)[number];

export type NanoBananaConfig = {
  aspectRatio: NanoBananaAspectRatio;
  outputFormat: OutputFormat;
  resolution: ImageResolution;
};

export type GptImage2Config = {
  aspectRatio: GptImage2AspectRatio;
  resolution: ImageResolution;
};

export type ImageGenerationConfigs = {
  "gpt-image2": GptImage2Config;
  "nano-banana": NanoBananaConfig;
};

export type ImageGenerationConfig =
  | ({ modelId: "gpt-image2" } & GptImage2Config)
  | ({ modelId: "nano-banana" } & NanoBananaConfig);

export const DEFAULT_IMAGE_GENERATION_CONFIGS = {
  "gpt-image2": {
    aspectRatio: "1:1",
    resolution: "1K",
  },
  "nano-banana": {
    aspectRatio: "1:1",
    outputFormat: "jpg",
    resolution: "1K",
  },
} satisfies ImageGenerationConfigs;

export const MODEL_REFERENCE_LIMITS = {
  "gpt-image2": 16,
  "nano-banana": 14,
} satisfies Record<ImageGenerationModelId, number>;

export function normalizeGptImage2Config(
  config: GptImage2Config,
): GptImage2Config {
  if (config.aspectRatio === "auto") {
    return { ...config, resolution: "1K" };
  }

  if (config.aspectRatio === "1:1" && config.resolution === "4K") {
    return { ...config, resolution: "2K" };
  }

  return config;
}

export function isGptImage2ResolutionAllowed(
  aspectRatio: GptImage2AspectRatio,
  resolution: ImageResolution,
) {
  if (aspectRatio === "auto") {
    return resolution === "1K";
  }

  if (aspectRatio === "1:1") {
    return resolution !== "4K";
  }

  return true;
}

export function getConfigSummary(
  modelId: ImageGenerationModelId,
  configs: ImageGenerationConfigs,
  referenceCount = 0,
) {
  const config = configs[modelId];
  const parts: string[] = [config.resolution, config.aspectRatio];

  if (modelId === "nano-banana") {
    parts.push(configs["nano-banana"].outputFormat);
  }

  if (referenceCount > 0) {
    parts.push(`${referenceCount} img`);
  }

  return parts.join(" · ");
}
