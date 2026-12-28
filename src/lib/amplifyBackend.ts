import type { createClient } from '@aws-amplifygen3/backend-client-js';
import type { DailyResult } from './storage';
import { parseNotebook } from './storage';
import type { Notebook } from './srs';

/**
 * Optional Amplify Gen 3 backend. Without both variables the app runs in guest mode on
 * localStorage, and the SDK chunk is never downloaded. With them, every call here is
 * best-effort: it resolves to null or false on failure and never interrupts a round.
 */
const url = import.meta.env.VITE_AMPLIFY_BACKEND_URL ?? '';
const key = import.meta.env.VITE_AMPLIFY_BACKEND_PUBLISHABLE_KEY ?? '';

export const backendConfigured = url !== '' && key !== '';

type Client = ReturnType<typeof createClient<any>>;
let clientPromise: Promise<Client> | undefined;

function getClient(): Promise<Client> {
  clientPromise ??= import('@aws-amplifygen3/backend-client-js').then((sdk) =>
    sdk.createClient<any>(url, key),
  );
  return clientPromise;
}

async function attempt<T>(run: (client: Client) => Promise<T>, fallback: T): Promise<T> {
  if (!backendConfigured) return fallback;
  try {
    return await run(await getClient());
  } catch {
    return fallback;
  }
}

/** Also completes a redirect sign-in, so call it once when the app loads. */
export const isSignedIn = (): Promise<boolean> =>
  attempt(async (c) => Boolean((await c.auth.getSession()).data?.session?.user), false);

export const signIn = (): Promise<void> =>
  attempt(async (c) => {
    window.location.assign(c.auth.hostedSignInUrl({ redirectUri: `${window.location.origin}/` }));
  }, undefined);

export const signOut = (): Promise<void> =>
  attempt(async (c) => {
    await c.auth.signOut();
  }, undefined);

/** Server-side verdict for one daily card; null when the server could not be asked. */
export const checkDailyAnswer = (
  dateKey: string,
  position: number,
  serviceId: string,
): Promise<boolean | null> =>
  attempt<boolean | null>(async (c) => {
    const { data, error } = await c.rpc('check_daily_answer', {
      p_day: dateKey,
      p_position: position,
      p_service_id: serviceId,
    });
    return error || typeof data !== 'boolean' ? null : data;
  }, null);

/** True when the server agrees with every card, false when it disagrees, null when unavailable. */
export async function verifyDaily(result: DailyResult): Promise<boolean | null> {
  if (!backendConfigured) return null;
  const verdicts = await Promise.all(
    result.outcomes.map((o, i) => checkDailyAnswer(result.dateKey, i + 1, o.pickedId)),
  );
  if (verdicts.includes(null)) return null;
  return verdicts.every((v, i) => v === result.outcomes[i]!.correct);
}

/** Sends only the picks and tiers; the database computes the score. One entry per user per day. */
export const saveDailyScore = (result: DailyResult): Promise<boolean> =>
  attempt(async (c) => {
    const { error } = await c.from('daily_scores').insert({
      day: result.dateKey,
      answers: result.outcomes.map((o) => o.pickedId),
      tiers: result.outcomes.map((o) => o.tier),
    });
    return !error;
  }, false);

export const pushNotebook = (book: Notebook): Promise<boolean> =>
  attempt(async (c) => {
    const rows = Object.values(book).map((r) => ({
      service_id: r.serviceId,
      mistakes: r.mistakes,
      correct: r.correct,
      box: r.box,
      ease: r.ease,
      interval_days: r.intervalDays,
      due: r.due,
      last_missed: r.lastMissed,
      confusions: r.confusions,
    }));
    if (rows.length === 0) return true;
    const { error } = await c.from('user_mistakes').upsert(rows, { onConflict: 'user_id,service_id' });
    return !error;
  }, false);

export const pullNotebook = (): Promise<Notebook | null> =>
  attempt<Notebook | null>(async (c) => {
    const { data, error } = await c
      .from('user_mistakes')
      .select('service_id, mistakes, correct, box, ease, interval_days, due, last_missed, confusions');
    if (error || !Array.isArray(data)) return null;
    return parseNotebook(
      Object.fromEntries(
        data.map((r: Record<string, unknown>) => [
          String(r.service_id),
          {
            serviceId: r.service_id,
            mistakes: r.mistakes,
            correct: r.correct,
            box: r.box,
            ease: Number(r.ease),
            intervalDays: r.interval_days,
            due: r.due,
            lastMissed: r.last_missed,
            confusions: r.confusions,
          },
        ]),
      ),
    );
  }, null);

export const clearRemoteNotebook = (): Promise<boolean> =>
  attempt(async (c) => {
    // Row level security limits this to the caller's rows; the filter only satisfies "no unscoped delete".
    const { error } = await c.from('user_mistakes').delete().gte('mistakes', 0);
    return !error;
  }, false);

/** Per service, the copy with more recorded slaps is the more recent one. */
export function mergeNotebooks(a: Notebook, b: Notebook): Notebook {
  const merged: Notebook = { ...a };
  for (const [id, r] of Object.entries(b)) {
    const mine = merged[id];
    if (!mine || r.mistakes + r.correct > mine.mistakes + mine.correct) merged[id] = r;
  }
  return merged;
}
