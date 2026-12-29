import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { PAIR_CONTRASTS, PAIR_ROWS } from '../../data/contrasts';
import { SERVICES, isServiceId } from '../../data/services';
import { getContrast } from '../contrast';

const JAPANESE = /[\u3040-\u30ff\u4e00-\u9fff]/;

describe('card content', () => {
  it('has 39 unique services, each with an official icon', () => {
    expect(SERVICES).toHaveLength(39);
    expect(new Set(SERVICES.map((s) => s.id)).size).toBe(39);
    for (const s of SERVICES) expect(existsSync(`public/aws-icons/${s.id}.svg`), s.id).toBe(true);
  });

  it('is written in both languages', () => {
    for (const s of SERVICES) {
      for (const text of [s.category, ...s.clues, s.responsibility, s.whenToPick]) {
        expect(text.en, s.id).not.toBe('');
        expect(text.en, s.id).not.toMatch(JAPANESE);
        expect(text.ja, s.id).toMatch(JAPANESE);
      }
    }
  });

  it('never names the service in its own clues', () => {
    for (const s of SERVICES) {
      const names = [s.name, s.fullName, s.fullName.replace(/^(AWS|Amazon) /, '')];
      for (const clue of s.clues.flatMap((c) => [c.en, c.ja])) {
        for (const name of names) {
          const pattern = new RegExp(`(?<![A-Za-z0-9])${name}(?![A-Za-z0-9])`, 'i');
          expect(clue, `${s.id} leaks "${name}"`).not.toMatch(pattern);
        }
      }
    }
  });

  it('has three non-empty clues per card, none repeated within a language', () => {
    for (const lang of ['en', 'ja'] as const) {
      const clues = SERVICES.flatMap((s) => s.clues.map((c) => c[lang].trim()));
      expect(clues).toHaveLength(SERVICES.length * 3);
      expect(clues.every(Boolean), lang).toBe(true);
      expect(clues.filter((c, i) => clues.indexOf(c) !== i), lang).toEqual([]);
    }
  });

  it('lists real, distinct confusable peers', () => {
    for (const s of SERVICES) {
      expect(s.confusedWith.length, s.id).toBeGreaterThanOrEqual(3);
      expect(new Set(s.confusedWith).size, s.id).toBe(s.confusedWith.length);
      expect(s.confusedWith).not.toContain(s.id);
      expect(s.confusedWith.every(isServiceId), s.id).toBe(true);
    }
  });
});

describe('getContrast', () => {
  it('returns the curated line for a major pair, in either order', () => {
    const line = getContrast('sqs', 'sns');
    expect(line.kind).toBe('curated');
    expect(line.text.en).toContain('SQS');
    expect(line.text.en).toContain('SNS');
    expect(getContrast('sns', 'sqs')).toEqual(line);
  });

  it('has a curated line for every pair the cards call confusable', () => {
    for (const s of SERVICES) {
      for (const peer of s.confusedWith) expect(getContrast(s.id, peer).kind, `${s.id}/${peer}`).toBe('curated');
    }
  });

  it('has no duplicate or unknown pairs', () => {
    expect(PAIR_CONTRASTS.size).toBe(PAIR_ROWS.length);
    for (const [a, b] of PAIR_ROWS) {
      expect(isServiceId(a) && isServiceId(b) && a !== b, `${a}/${b}`).toBe(true);
    }
  });

  it('gives an informative line naming both services for every possible pair', () => {
    for (const a of SERVICES) {
      for (const b of SERVICES) {
        if (a.id === b.id) continue;
        const { kind, text } = getContrast(a.id, b.id);
        if (kind === 'derived') {
          for (const s of [a, b]) {
            expect(text.en).toContain(`${s.name} when ${s.whenToPick.en}`);
            expect(text.ja).toContain(s.whenToPick.ja);
          }
        }
      }
    }
  });

  it('refuses to contrast a service with itself', () => {
    expect(() => getContrast('s3', 's3')).toThrow();
  });
});
