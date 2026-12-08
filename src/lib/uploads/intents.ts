/**
 * What may be uploaded, by whom, where, and how big (pure: client-safe).
 * The server signs an upload only for a known intent and re-checks the
 * object (prefix, owner, size, type) before any record points at it.
 */
import type { Bucket } from "@/lib/storage/types";

export const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;
export const DOC_TYPES = [
  "application/pdf",
  ...IMAGE_TYPES,
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation",
] as const;

export type UploadIntent = "slip" | "material" | "question-image" | "exam-paper" | "answer" | "corrected";

export const INTENTS = {
  /** Bank slip photo: student, private bucket, compressed on the phone first. */
  slip: { role: "STUDENT", types: IMAGE_TYPES as readonly string[], maxBytes: 3 * 1024 * 1024 },
  /** Tutes / papers: teacher; bucket follows visibility. */
  material: { role: "ADMIN", types: DOC_TYPES as readonly string[], maxBytes: 60 * 1024 * 1024 },
  /** Picture inside an MCQ question (private; served through the exam gate). */
  "question-image": { role: "ADMIN", types: IMAGE_TYPES as readonly string[], maxBytes: 5 * 1024 * 1024 },
  /** Essay question paper. */
  "exam-paper": { role: "ADMIN", types: ["application/pdf", ...IMAGE_TYPES] as readonly string[], maxBytes: 30 * 1024 * 1024 },
  /** Student's answer-sheet photo, compressed on the phone first. */
  answer: { role: "STUDENT", types: IMAGE_TYPES as readonly string[], maxBytes: 3 * 1024 * 1024 },
  /** Teacher's marked/annotated answer image. */
  corrected: { role: "ADMIN", types: IMAGE_TYPES as readonly string[], maxBytes: 5 * 1024 * 1024 },
} as const satisfies Record<UploadIntent, { role: string; types: readonly string[]; maxBytes: number }>;

export const EXT: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "application/pdf": "pdf",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": "docx",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation": "pptx",
};

export function bucketFor(intent: UploadIntent, visibility?: string): Bucket {
  return intent === "material" && visibility === "PUBLIC" ? "public" : "private";
}

/** Key prefix an intent's uploads must live under (owner-scoped for slips). */
export function prefixFor(intent: UploadIntent, userId: string): string {
  switch (intent) {
    case "slip":
      return `slips/${userId}/`;
    case "answer":
      return `answers/${userId}/`;
    case "material":
      return "materials/";
    case "question-image":
    case "exam-paper":
      return "exams/";
    case "corrected":
      return "corrected/";
  }
}

/** File name safe for a storage key, keeping Sinhala letters readable. */
export function safeFileName(name: string): string {
  const cleaned = name
    .normalize("NFC")
    .replace(/[^\p{L}\p{M}\p{N}._ -]+/gu, "")
    .replace(/\s+/g, "-")
    .replace(/^[.-]+/, "")
    .slice(0, 80);
  return cleaned || "file";
}
