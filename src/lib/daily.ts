import { buildQuestion, dailyAnswerIds, type Question } from './deck';
import { createRng, hash32 } from './rng';
import { medalFor, totalScore, type Outcome } from './scoring';

/** The daily deck rolls over at 00:00 UTC so the whole world shares one deck at any moment. */
export function utcDateKey(now: Date = new Date()): string {
  return now.toISOString().slice(0, 10);
}

export function buildDailyRound(dateKey: string): Question[] {
  const rng = createRng(hash32(`board:${dateKey}`));
  return dailyAnswerIds(dateKey).map((id) => buildQuestion(id, 9, rng));
}

/** Spoiler-free: medals only, no service names. */
export function shareText(dateKey: string, outcomes: readonly Outcome[], url?: string): string {
  const medals = outcomes.map((o) => medalFor(o));
  const rows: string[] = [];
  for (let i = 0; i < medals.length; i += 5) rows.push(medals.slice(i, i + 5).join(''));
  const correct = outcomes.filter((o) => o.correct).length;
  return [
    `AWS Service Karuta — Daily ${dateKey}`,
    ...rows,
    `${totalScore(outcomes)} pts · ${correct}/${outcomes.length}`,
    ...(url ? [url] : []),
  ].join('\n');
}
