import { SERVICES, getService } from '../data/services';
import type { Family } from '../data/types';
import { hash32, shuffle, type Rng } from './rng';

export type DeckId = 'all' | Family | 'daily' | 'review';

export interface Question {
  answerId: string;
  /** Service ids on the tatami, answer included, in display order. */
  board: string[];
}

export const ROUND_SIZE = 10;

export const DECK_IDS: readonly ('all' | Family)[] = [
  'all', 'messaging', 'compute', 'networking', 'storage-db', 'security-ops', 'analytics-ai',
];

export function deckServiceIds(deck: 'all' | Family): string[] {
  return SERVICES.filter((s) => deck === 'all' || s.family === deck).map((s) => s.id);
}

/** Small families get a 6-card board; larger pools fill the full 3x3 tatami. */
export function boardSizeFor(poolSize: number): number {
  return poolSize <= 6 ? 6 : 9;
}

/**
 * Picks distractors in order of how easily they are mistaken for the answer:
 * named confusables (either direction), then family peers, then anything else.
 */
export function pickDistractors(answerId: string, count: number, rng: Rng): string[] {
  const answer = getService(answerId);
  const others = SERVICES.filter((s) => s.id !== answerId);
  const direct = others.filter((s) => answer.confusedWith.includes(s.id));
  const reverse = others.filter((s) => !direct.includes(s) && s.confusedWith.includes(answerId));
  const near = [...direct, ...reverse];
  const family = others.filter((s) => !near.includes(s) && s.family === answer.family);
  const rest = others.filter((s) => !near.includes(s) && s.family !== answer.family);
  return [direct, reverse, family, rest]
    .flatMap((group) => shuffle(group, rng))
    .slice(0, count)
    .map((s) => s.id);
}

export function buildQuestion(answerId: string, boardSize: number, rng: Rng): Question {
  const board = shuffle([answerId, ...pickDistractors(answerId, boardSize - 1, rng)], rng);
  return { answerId, board };
}

export function buildRound(deck: 'all' | Family, rng: Rng): Question[] {
  const pool = deckServiceIds(deck);
  const size = boardSizeFor(pool.length);
  return shuffle(pool, rng).slice(0, ROUND_SIZE).map((id) => buildQuestion(id, size, rng));
}

/** Keeps the caller's order: the most urgent review cards come first. */
export function buildReviewRound(ids: readonly string[], rng: Rng): Question[] {
  return ids.slice(0, ROUND_SIZE).map((id) => buildQuestion(id, 9, rng));
}

/**
 * The day's ten answers: every service is ranked by hash("YYYY-MM-DD:<id>").
 * Kept this simple on purpose so Postgres can reproduce it for server-side checks.
 */
export function dailyAnswerIds(dateKey: string): string[] {
  return SERVICES.map((s) => ({ id: s.id, h: hash32(`${dateKey}:${s.id}`) }))
    .sort((a, b) => a.h - b.h || (a.id < b.id ? -1 : 1))
    .slice(0, ROUND_SIZE)
    .map((s) => s.id);
}
