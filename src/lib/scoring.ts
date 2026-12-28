export type Tier = 1 | 2 | 3;

export interface Outcome {
  answerId: string;
  pickedId: string;
  tier: Tier;
  correct: boolean;
  /** Consecutive correct slaps including this one; 0 after a miss. */
  streak: number;
  base: number;
  bonus: number;
}

export const TIER_POINTS: Record<Tier, number> = { 1: 300, 2: 200, 3: 100 };
export const COMBO_STEP = 20;
export const COMBO_CAP = 100;

/** +20 per card from the second in a row, capped at +100. */
export function comboBonus(streak: number): number {
  return Math.min(Math.max(streak - 1, 0) * COMBO_STEP, COMBO_CAP);
}

export function scoreSlap(
  slap: { answerId: string; pickedId: string; tier: Tier },
  previousStreak: number,
): Outcome {
  const correct = slap.answerId === slap.pickedId;
  const streak = correct ? previousStreak + 1 : 0;
  return {
    ...slap,
    correct,
    streak,
    base: correct ? TIER_POINTS[slap.tier] : 0,
    bonus: correct ? comboBonus(streak) : 0,
  };
}

export const totalScore = (outcomes: readonly Outcome[]): number =>
  outcomes.reduce((sum, o) => sum + o.base + o.bonus, 0);

export const bestStreak = (outcomes: readonly Outcome[]): number =>
  outcomes.reduce((best, o) => Math.max(best, o.streak), 0);

export function medalFor(o: Pick<Outcome, 'correct' | 'tier'>): string {
  if (!o.correct) return '❌';
  return { 1: '🥇', 2: '🥈', 3: '🥉' }[o.tier];
}
