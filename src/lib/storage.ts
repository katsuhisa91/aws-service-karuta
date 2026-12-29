import { isServiceId } from '../data/services';
import type { Lang } from '../data/types';
import { browserLanguages, resolveLanguage } from './language';
import type { Outcome } from './scoring';
import type { MistakeRecord, Notebook } from './srs';

export type CardMode = 'icon' | 'text';

export interface Settings {
  lang: Lang;
  cardMode: CardMode;
  voice: boolean;
}

export interface DailyResult {
  dateKey: string;
  outcomes: Outcome[];
}

const PREFIX = 'aws-karuta:v1:';

/** Storage can be blocked (private mode, quota). The game must keep working without it. */
function read(key: string): unknown {
  try {
    const raw = window.localStorage.getItem(PREFIX + key);
    return raw === null ? null : JSON.parse(raw);
  } catch {
    return null;
  }
}

function write(key: string, value: unknown): void {
  try {
    window.localStorage.setItem(PREFIX + key, JSON.stringify(value));
  } catch {
    // Progress simply is not kept for this visit.
  }
}

const isObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

/** Set only by a click on the language toggle, so its presence marks a manual choice. */
export function loadManualLang(): Lang | null {
  const v = read('manual-lang');
  return v === 'ja' || v === 'en' ? v : null;
}

export const saveManualLang = (lang: Lang): void => write('manual-lang', lang);

export function loadSettings(): Settings {
  const saved = read('settings');
  const v = isObject(saved) ? saved : {};
  return {
    // Settings are saved automatically on mount, so the saved lang says nothing about user intent.
    lang: resolveLanguage(loadManualLang(), browserLanguages(window.navigator)),
    cardMode: v.cardMode === 'text' ? 'text' : 'icon',
    voice: v.voice === true,
  };
}

export const saveSettings = (s: Settings): void => write('settings', s);

const isRecord = (v: unknown): v is MistakeRecord =>
  isObject(v) && isServiceId(v.serviceId) &&
  ['mistakes', 'correct', 'box', 'ease', 'intervalDays'].every((k) => Number.isFinite(v[k])) &&
  typeof v.due === 'string' && typeof v.lastMissed === 'string' && isObject(v.confusions);

export function parseNotebook(v: unknown): Notebook {
  if (!isObject(v)) return {};
  return Object.fromEntries(
    Object.values(v).filter(isRecord).map((r) => [
      r.serviceId,
      { ...r, confusions: Object.fromEntries(Object.entries(r.confusions).filter(([id]) => isServiceId(id))) },
    ]),
  );
}

export const loadNotebook = (): Notebook => parseNotebook(read('notebook'));
export const saveNotebook = (book: Notebook): void => write('notebook', book);

const isOutcome = (v: unknown): v is Outcome =>
  isObject(v) && isServiceId(v.answerId) && isServiceId(v.pickedId) &&
  (v.tier === 1 || v.tier === 2 || v.tier === 3) && typeof v.correct === 'boolean' &&
  Number.isFinite(v.streak) && Number.isFinite(v.base) && Number.isFinite(v.bonus);

export function loadDaily(dateKey: string): DailyResult | null {
  const v = read('daily');
  if (!isObject(v) || v.dateKey !== dateKey || !Array.isArray(v.outcomes)) return null;
  return v.outcomes.length > 0 && v.outcomes.every(isOutcome)
    ? { dateKey, outcomes: v.outcomes }
    : null;
}

export const saveDaily = (r: DailyResult): void => write('daily', r);

export function hasSlapped(): boolean {
  if (read('first-slap') === true) return true;
  // Returning players may have saved rounds from before the coach was introduced.
  const daily = read('daily');
  return (isObject(daily) && Array.isArray(daily.outcomes) && daily.outcomes.some(isOutcome))
    || Object.keys(loadNotebook()).length > 0;
}

export const rememberSlap = (): void => write('first-slap', true);
