import { describe, expect, it } from 'vitest';
import { SERVICES } from '../../data/services';
import { buildDailyRound, shareText, utcDateKey } from '../daily';
import { dailyAnswerIds } from '../deck';
import { scoreSlap, type Outcome, type Tier } from '../scoring';

describe('daily deck', () => {
  it('is identical for everyone on the same date', () => {
    expect(buildDailyRound('2026-12-26')).toEqual(buildDailyRound('2026-12-26'));
  });

  it('is pinned, because the database derives the same deck', () => {
    expect(dailyAnswerIds('2026-12-26')).toMatchInlineSnapshot(`
      [
        "secrets-manager",
        "iam",
        "ecs",
        "fargate",
        "elasticache",
        "rds",
        "eventbridge",
        "cognito",
        "efs",
        "waf",
      ]
    `);
  });

  it('has ten distinct answers and changes every day', () => {
    const decks = Array.from({ length: 60 }, (_, i) =>
      dailyAnswerIds(utcDateKey(new Date(Date.UTC(2026, 11, 26 + i)))));
    for (const deck of decks) expect(new Set(deck).size).toBe(10);
    expect(new Set(decks.map((d) => d.join())).size).toBe(60);
  });

  it('gives every service a turn over a season', () => {
    const seen = new Set(Array.from({ length: 90 }, (_, i) =>
      dailyAnswerIds(utcDateKey(new Date(Date.UTC(2027, 0, 1 + i))))).flat());
    expect(seen.size).toBe(SERVICES.length);
  });

  it('uses the UTC calendar date', () => {
    expect(utcDateKey(new Date('2026-12-26T23:59:59Z'))).toBe('2026-12-26');
    expect(utcDateKey(new Date('2026-12-27T08:59:00+09:00'))).toBe('2026-12-26');
  });
});

describe('shareText', () => {
  it('shows medals and the score without naming any service', () => {
    const tiers: Tier[] = [1, 2, 3, 1, 1, 1, 1, 1, 1, 1];
    const outcomes = dailyAnswerIds('2026-12-26').reduce<Outcome[]>((all, answerId, i, ids) => {
      const pickedId = i === 3 ? ids[0]! : answerId;
      return [...all, scoreSlap({ answerId, pickedId, tier: tiers[i]! }, all.at(-1)?.streak ?? 0)];
    }, []);
    const text = shareText('2026-12-26', outcomes, 'https://example.com/');
    expect(text.split('\n')).toEqual([
      'AWS Service Karuta — Daily 2026-12-26',
      '🥇🥈🥉❌🥇',
      '🥇🥇🥇🥇🥇',
      '2760 pts · 9/10',
      'https://example.com/',
    ]);
  });
});
