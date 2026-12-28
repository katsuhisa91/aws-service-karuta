import { describe, expect, it } from 'vitest';
import { SERVICES, getService } from '../../data/services';
import { DECK_IDS, buildReviewRound, buildRound, deckServiceIds, pickDistractors } from '../deck';
import { createRng } from '../rng';

describe('buildRound', () => {
  it.each(DECK_IDS)('deals a fair %s round', (deck) => {
    for (let seed = 0; seed < 20; seed++) {
      const round = buildRound(deck, createRng(seed));
      const pool = deckServiceIds(deck);
      expect(round).toHaveLength(Math.min(10, pool.length));
      expect(new Set(round.map((q) => q.answerId)).size).toBe(round.length);
      for (const q of round) {
        expect(pool).toContain(q.answerId);
        expect(q.board.length).toBeGreaterThanOrEqual(6);
        expect(q.board.length).toBeLessThanOrEqual(9);
        expect(new Set(q.board).size).toBe(q.board.length);
        expect(q.board.filter((id) => id === q.answerId)).toHaveLength(1);
      }
    }
  });

  it('covers every service across the family decks exactly once', () => {
    const ids = DECK_IDS.filter((d) => d !== 'all').flatMap(deckServiceIds);
    expect(ids.sort()).toEqual(SERVICES.map((s) => s.id).sort());
  });

  it('does not always place the answer in the same spot', () => {
    const spots = Array.from({ length: 40 }, (_, seed) => {
      const q = buildRound('all', createRng(seed))[0]!;
      return q.board.indexOf(q.answerId);
    });
    expect(new Set(spots).size).toBeGreaterThan(5);
  });
});

describe('pickDistractors', () => {
  it('puts every named confusable on the board first', () => {
    for (const s of SERVICES) {
      const picks = pickDistractors(s.id, 8, createRng(7));
      const direct = picks.slice(0, s.confusedWith.length);
      expect([...direct].sort(), s.id).toEqual([...s.confusedWith].sort());
    }
  });

  it('fills up with family peers before unrelated services', () => {
    const picks = pickDistractors('kms', 38, createRng(1));
    const lastPeer = Math.max(...picks.map((id, i) => (getService(id).family === 'security-ops' ? i : -1)));
    const related = (id: string) =>
      getService('kms').confusedWith.includes(id) || getService(id).confusedWith.includes('kms') ||
      getService(id).family === 'security-ops';
    expect(picks.slice(0, lastPeer + 1).every(related)).toBe(true);
  });
});

describe('buildReviewRound', () => {
  it('keeps the most urgent cards first and caps the round at ten', () => {
    const ids = SERVICES.slice(0, 14).map((s) => s.id);
    const round = buildReviewRound(ids, createRng(3));
    expect(round.map((q) => q.answerId)).toEqual(ids.slice(0, 10));
  });
});
