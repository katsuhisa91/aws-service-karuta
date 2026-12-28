import { describe, expect, it } from 'vitest';
import { bestStreak, comboBonus, medalFor, scoreSlap, totalScore, type Outcome, type Tier } from '../scoring';

const slap = (tier: Tier, correct: boolean, streak: number): Outcome =>
  scoreSlap({ answerId: 'sqs', pickedId: correct ? 'sqs' : 'sns', tier }, streak);

describe('scoring', () => {
  it('pays 300, 200 or 100 depending on how early the slap was', () => {
    expect([1, 2, 3].map((t) => slap(t as Tier, true, 0).base)).toEqual([300, 200, 100]);
  });

  it('grows the combo from the second correct card and caps it', () => {
    expect([0, 1, 2, 3, 6, 7, 10].map(comboBonus)).toEqual([0, 0, 20, 40, 100, 100, 100]);
  });

  it('pays nothing for a miss and restarts the combo', () => {
    const miss = slap(1, false, 4);
    expect(miss).toMatchObject({ correct: false, base: 0, bonus: 0, streak: 0 });
    expect(slap(1, true, miss.streak)).toMatchObject({ streak: 1, bonus: 0 });
  });

  it('adds up a round', () => {
    const a = slap(1, true, 0);
    const b = slap(2, true, a.streak);
    const c = slap(3, false, b.streak);
    const d = slap(3, true, c.streak);
    expect(totalScore([a, b, c, d])).toBe(300 + 220 + 0 + 100);
    expect(bestStreak([a, b, c, d])).toBe(2);
    expect([a, b, c, d].map(medalFor)).toEqual(['🥇', '🥈', '❌', '🥉']);
  });

  it('handles an empty round', () => {
    expect(totalScore([])).toBe(0);
    expect(bestStreak([])).toBe(0);
  });
});
