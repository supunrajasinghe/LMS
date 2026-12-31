/** Material enums and labels. Pure: safe for client components (the model file is not). */
export const MATERIAL_TYPES = ["TUTE", "PAST_PAPER", "MODEL_PAPER", "SYLLABUS", "VIDEO"] as const;
export type MaterialType = (typeof MATERIAL_TYPES)[number];

export const MATERIAL_TYPE_LABELS = {
  TUTE: "Notes & tutes",
  PAST_PAPER: "Past papers",
  MODEL_PAPER: "Model papers",
  SYLLABUS: "Syllabus",
  VIDEO: "Videos",
} as const satisfies Record<MaterialType, string>;
