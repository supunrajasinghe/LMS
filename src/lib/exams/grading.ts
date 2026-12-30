export function percent(score: number | null | undefined, total: number | null | undefined): number | null {
  if (score == null || !total) return null;
  return Math.round((score / total) * 100);
}
