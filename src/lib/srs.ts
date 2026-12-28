import type { Outcome, Tier } from './scoring';

/** Leitner box 1 (new mistake) to 5 (mastered), with an SM-2 ease factor stretching the later gaps. */
export type Box = 1 | 2 | 3 | 4 | 5;

export interface MistakeRecord {
  serviceId: string;
  mistakes: number;
  correct: number;
  box: Box;
  ease: number;
  intervalDays: number;
  /** YYYY-MM-DD on the player's own calendar. */
  due: string;
  lastMissed: string;
  /** Wrongly slapped service id -> how many times. */
  confusions: Record<string, number>;
}

export type Notebook = Record<string, MistakeRecord>;

export const MASTERED_BOX: Box = 5;
const START_EASE = 2.5;
const MIN_EASE = 1.3;
const QUALITY: Record<Tier, number> = { 1: 5, 2: 4, 3: 3 };

export function localDateKey(now: Date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

export function addDays(dateKey: string, days: number): string {
  const d = new Date(`${dateKey}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** SM-2 ease update; quality runs from 0 (blackout) to 5 (instant). */
export function nextEase(ease: number, quality: number): number {
  const miss = 5 - quality;
  const next = ease + 0.1 - miss * (0.08 + miss * 0.02);
  return Math.max(MIN_EASE, Math.round(next * 100) / 100);
}

function nextInterval(box: Box, previous: number, ease: number): number {
  if (box === 2) return 1;
  if (box === 3) return 3;
  return Math.max(previous + 1, Math.round(previous * ease));
}

/**
 * Applies one slap. Services never missed are not tracked. A correct slap promotes a card
 * only when it is due, so replaying the same card in one sitting cannot fake mastery.
 */
export function recordSlap(
  book: Notebook,
  slap: Pick<Outcome, 'answerId' | 'pickedId' | 'tier' | 'correct'>,
  today: string,
): Notebook {
  const prev = book[slap.answerId];

  if (!slap.correct) {
    const confusions = { ...prev?.confusions };
    confusions[slap.pickedId] = (confusions[slap.pickedId] ?? 0) + 1;
    return {
      ...book,
      [slap.answerId]: {
        serviceId: slap.answerId,
        mistakes: (prev?.mistakes ?? 0) + 1,
        correct: prev?.correct ?? 0,
        box: 1,
        ease: nextEase(prev?.ease ?? START_EASE, 2),
        intervalDays: 0,
        due: today,
        lastMissed: today,
        confusions,
      },
    };
  }

  if (!prev) return book;
  const correct = prev.correct + 1;
  if (prev.due > today) return { ...book, [slap.answerId]: { ...prev, correct } };

  const box = Math.min(prev.box + 1, MASTERED_BOX) as Box;
  const ease = nextEase(prev.ease, QUALITY[slap.tier]);
  const intervalDays = nextInterval(box, prev.intervalDays, ease);
  return {
    ...book,
    [slap.answerId]: { ...prev, correct, box, ease, intervalDays, due: addDays(today, intervalDays) },
  };
}

export const isDue = (r: MistakeRecord, today: string): boolean => r.due <= today;

/** Most urgent first: earliest due date, then lowest box, then most mistakes. */
export function sortedRecords(book: Notebook): MistakeRecord[] {
  return Object.values(book).sort(
    (a, b) =>
      a.due.localeCompare(b.due) || a.box - b.box || b.mistakes - a.mistakes ||
      a.serviceId.localeCompare(b.serviceId),
  );
}

/** Due cards; if nothing is due, every card in the notebook, so review is always playable. */
export function reviewQueue(book: Notebook, today: string): string[] {
  const all = sortedRecords(book);
  const due = all.filter((r) => isDue(r, today));
  return (due.length > 0 ? due : all).map((r) => r.serviceId);
}
