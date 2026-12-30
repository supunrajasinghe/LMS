"use client";

import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { toast } from "sonner";
import { saveAnswerAction, submitAttemptAction } from "@/lib/exams/student-actions";
import { useMessage, useT } from "@/lib/i18n/client";

export type Answer = { selected: number[]; text: string };
export const EMPTY_ANSWER: Answer = { selected: [], text: "" };
export const isAnswered = (a: Answer | undefined) => Boolean(a && (a.selected.length || a.text.trim()));

const TYPING_PAUSE_MS = 800;

type Options = { examId: string; initialAnswers: Record<number, Answer>; deadline: string; serverNow: string };

/**
 * A timed attempt in the browser, shared by the MCQ player and the answer
 * sheet. Taps save at once, writing saves when the student pauses, and
 * anything still unsaved is sent again before the paper is handed in. The
 * server holds the clock: a refresh or a wrong phone clock changes nothing.
 */
export function useAttempt({ examId, initialAnswers, deadline, serverNow }: Options) {
  const [answers, setAnswers] = useState(initialAnswers);
  const [saving, setSaving] = useState(0);
  const [unsaved, setUnsaved] = useState<Set<number>>(new Set());
  const [failed, setFailed] = useState<Set<number>>(new Set());
  const [submitting, startSubmit] = useTransition();
  const latest = useRef(initialAnswers);
  const dirty = useRef(new Set<number>());
  const typing = useRef(new Map<number, ReturnType<typeof setTimeout>>());
  const submitted = useRef(false);
  const t = useT();
  const tm = useMessage();

  // Device clock vs server clock, so a wrong phone clock can't add time.
  const [skew] = useState(() => new Date(serverNow).getTime() - Date.now());
  const deadlineMs = new Date(deadline).getTime();
  const [left, setLeft] = useState(() => deadlineMs - (Date.now() + skew));

  /** Sends one question's current answer. */
  const push = useCallback(
    async (qi: number): Promise<"saved" | "failed" | "expired"> => {
      clearTimeout(typing.current.get(qi));
      typing.current.delete(qi);
      const sent = latest.current[qi] ?? EMPTY_ANSWER;
      setSaving((n) => n + 1);
      try {
        const res = await saveAnswerAction(examId, qi, sent);
        if (res.expired) return "expired";
        if (res.error) {
          toast.error(tm(res.error));
          setFailed((f) => new Set(f).add(qi));
          return "failed";
        }
        // Changed again while this was on its way: still to be saved.
        if (latest.current[qi] === sent) dirty.current.delete(qi);
        setUnsaved(new Set(dirty.current));
        setFailed((f) => new Set([...f].filter((x) => x !== qi)));
        return "saved";
      } catch {
        setFailed((f) => new Set(f).add(qi));
        return "failed";
      } finally {
        setSaving((n) => n - 1);
      }
    },
    [examId, tm],
  );

  /** `timeUp`: hand in what was saved, even when a last save failed. */
  const submit = useCallback(
    (timeUp: boolean) => {
      if (submitted.current) return;
      submitted.current = true;
      startSubmit(async () => {
        let over = timeUp;
        for (const qi of [...dirty.current]) {
          if ((await push(qi)) === "expired") {
            over = true;
            break;
          }
        }
        if (dirty.current.size > 0 && !over) {
          submitted.current = false;
          toast.error(t.sheet.saveFirst);
          return;
        }
        const res = await submitAttemptAction(examId);
        if (res?.error) {
          submitted.current = false;
          toast.error(tm(res.error));
        }
      });
    },
    [examId, push, t, tm],
  );

  useEffect(() => {
    const timer = setInterval(() => {
      const ms = deadlineMs - (Date.now() + skew);
      setLeft(ms);
      if (ms <= 0) {
        clearInterval(timer);
        submit(true);
      }
    }, 500);
    return () => clearInterval(timer);
  }, [deadlineMs, skew, submit]);

  function change(qi: number, answer: Answer) {
    latest.current = { ...latest.current, [qi]: answer };
    dirty.current.add(qi);
    setAnswers(latest.current);
    setUnsaved(new Set(dirty.current));
  }

  async function saveNow(qi: number) {
    if ((await push(qi)) === "expired") submit(true);
  }

  /** Picks an option. `several`: options add up; otherwise the new one replaces the old. */
  function tap(qi: number, option: number, several: boolean) {
    if (submitted.current) return;
    const now = latest.current[qi]?.selected ?? [];
    const selected = !several ? [option] : now.includes(option) ? now.filter((o) => o !== option) : [...now, option];
    change(qi, { selected, text: "" });
    void saveNow(qi);
  }

  /** Clears a question, so it counts as not answered. */
  function clear(qi: number) {
    if (submitted.current) return;
    change(qi, EMPTY_ANSWER);
    void saveNow(qi);
  }

  function write(qi: number, text: string) {
    if (submitted.current) return;
    change(qi, { selected: [], text });
    clearTimeout(typing.current.get(qi));
    typing.current.set(qi, setTimeout(() => void saveNow(qi), TYPING_PAUSE_MS));
  }

  /** The student left the text box: don't wait for the pause. */
  function leave(qi: number) {
    if (dirty.current.has(qi) && !submitted.current) void saveNow(qi);
  }

  return { answers, failed, busy: saving > 0 || unsaved.size > 0, left, submitting, submit, tap, clear, write, leave };
}

export type Attempt = ReturnType<typeof useAttempt>;
