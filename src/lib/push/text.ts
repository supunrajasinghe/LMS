/** What notifications say, in the phone's language (plan 0001 D-46). Pure. */
import type { Lang } from "@/lib/i18n";
import { monthsText } from "@/lib/months";

export type PushText = { title: string; body: string };
/** `path` is the app screen a tap opens. */
export type PushMessage = PushText & { path: string };

/** Phones show a few lines; the app has the rest. */
export const clip = (s: string, n = 160) => {
  const flat = s.replace(/\s+/g, " ").trim();
  return flat.length > n ? `${flat.slice(0, n - 1).trimEnd()}…` : flat;
};

type Say = (lang: Lang) => PushMessage;
const say = (path: string, en: PushText, si: PushText): Say => (lang) => ({ ...(lang === "si" ? si : en), path });

export const pushText = {
  announcement: (title: string, body: string): Say => () => ({ title: clip(title, 80), body: clip(body), path: "/" }),
  approved: (batch: string, months: string[]): Say =>
    say(
      "/classes",
      { title: "Your classes are open", body: `${clip(batch, 60)}, ${monthsText(months)}: payment received.` },
      { title: "ඔබේ පන්ති විවෘතයි", body: `${clip(batch, 60)}, ${monthsText(months, "si")}: ගෙවීම ලැබුණා.` },
    ),
  rejected: (batch: string, months: string[], reason: string): Say =>
    say(
      "/payments",
      { title: "Your bank slip was not accepted", body: `${clip(batch, 60)}, ${monthsText(months)}: ${clip(reason, 100)}` },
      { title: "බැංකු ස්ලිප් එක පිළිගත්තේ නැත", body: `${clip(batch, 60)}, ${monthsText(months, "si")}: ${clip(reason, 100)}` },
    ),
  // No score here: a phone's lock screen is not private.
  marked: (examId: string, title: string): Say =>
    say(`/exam/${examId}`, { title: "Your paper is marked", body: clip(title, 120) }, { title: "ඔබේ පත්‍රය ලකුණු කර ඇත", body: clip(title, 120) }),
  paperOpen: (examId: string, title: string): Say =>
    say(`/exam/${examId}`, { title: "A paper is open now", body: clip(title, 120) }, { title: "ප්‍රශ්න පත්‍රයක් දැන් විවෘතයි", body: clip(title, 120) }),
  resultsOut: (examId: string, title: string): Say =>
    say(`/exam/${examId}`, { title: "Results are out", body: clip(title, 120) }, { title: "ප්‍රතිඵල නිකුත් විය", body: clip(title, 120) }),
};
