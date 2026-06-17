export const IMAGE_GENERATION_MODEL_IDS = ["gpt-image2", "nano-banana"] as const;

export type ImageGenerationModelId =
  (typeof IMAGE_GENERATION_MODEL_IDS)[number];

type ImageGenerationModel = {
  id: ImageGenerationModelId;
  name: string;
  provider: string;
  icon: "openai" | "nano-banana";
};

export const IMAGE_GENERATION_MODELS = {
  "gpt-image2": {
    id: "gpt-image2",
    name: "GPT Image2",
    provider: "OpenAI",
    icon: "openai",
  },
  "nano-banana": {
    id: "nano-banana",
    name: "Nano Banana",
    provider: "Google",
    icon: "nano-banana",
  },
} satisfies Record<ImageGenerationModelId, ImageGenerationModel>;

export const IMAGE_GENERATION_MODEL_OPTIONS = IMAGE_GENERATION_MODEL_IDS.map(
  (id) => IMAGE_GENERATION_MODELS[id],
);
