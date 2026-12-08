/** Pure MCQ grading: one mark per correct answer. */
export type McqAnswer = { questionIndex: number; selectedOptionIndex: number };

export function gradeMcq(
  questions: { correctOptionIndex: number }[],
  answers: McqAnswer[],
): { score: number; totalMarks: number } {
  const chosen = new Map<number, number>();
  for (const a of answers) chosen.set(a.questionIndex, a.selectedOptionIndex);
  const score = questions.reduce((n, q, i) => n + (chosen.get(i) === q.correctOptionIndex ? 1 : 0), 0);
  return { score, totalMarks: questions.length };
}

export function percent(score: number | null | undefined, total: number | null | undefined): number | null {
  if (score == null || !total) return null;
  return Math.round((score / total) * 100);
}
