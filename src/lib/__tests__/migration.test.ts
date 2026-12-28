import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { SERVICES } from '../../data/services';
import { utcDateKey } from '../daily';
import { dailyAnswerIds } from '../deck';
import { scoreSlap, totalScore, type Outcome, type Tier } from '../scoring';

/**
 * Runs the real migration in an embedded Postgres. The platform's auth schema and roles are
 * stubbed, so this covers our SQL, grants and policies, not the hosted backend itself.
 */
const db = new PGlite();
const today = utcDateKey();

async function as<T>(role: 'anon' | 'authenticated', uid: string | null, run: () => Promise<T>): Promise<T> {
  await db.query(`select set_config('test.uid', $1, false)`, [uid ?? '']);
  await db.exec(`set role ${role}`);
  try {
    return await run();
  } finally {
    await db.exec('reset role');
  }
}

beforeAll(async () => {
  await db.exec(`
    create role anon; create role authenticated;
    create schema auth;
    create table auth."user" (id text primary key);
    insert into auth."user" values ('alice'), ('bob');
    create function auth.uid() returns text language sql stable
      as $$ select nullif(current_setting('test.uid', true), '') $$;
    grant usage on schema auth to anon, authenticated;
  `);
  await db.exec(readFileSync('migrations/20261226000000_init_karuta_schema.sql', 'utf8'));
}, 60_000);

afterAll(() => db.close());

describe('daily deck in SQL', () => {
  it('knows the same services as the client', async () => {
    const { rows } = await db.query<{ ids: string[] }>('select private.karuta_service_ids() as ids');
    expect(rows[0]!.ids).toEqual(SERVICES.map((s) => s.id));
  });

  it('derives the same ten answers as the client', async () => {
    for (const day of ['2024-02-29', '2026-12-26', '2026-12-27', '2027-01-01', today]) {
      const { rows } = await db.query<{ ids: string[] }>('select private.daily_answers($1::date) as ids', [day]);
      expect(rows[0]!.ids).toEqual(dailyAnswerIds(day));
    }
  });

  it('checks answers for signed-out players without revealing future decks', async () => {
    const check = async (day: string, position: number, id: string) =>
      (await db.query<{ ok: boolean | null }>('select public.check_daily_answer($1, $2, $3) as ok', [day, position, id])).rows[0]!.ok;
    const answers = dailyAnswerIds(today);
    await as('anon', null, async () => {
      expect(await check(today, 1, answers[0]!)).toBe(true);
      expect(await check(today, 1, answers[1]!)).toBe(false);
      expect(await check(today, 11, answers[0]!)).toBeNull();
      expect(await check('2999-01-01', 1, dailyAnswerIds('2999-01-01')[0]!)).toBeNull();
    });
  });
});

describe('row level security', () => {
  const answers = dailyAnswerIds(today);
  const picks = answers.map((id, i) => (i === 3 ? answers[4]! : id));
  const tiers: Tier[] = [1, 2, 3, 1, 1, 1, 1, 1, 1, 1];
  const insertScore = () =>
    db.query<{ score: number; correct_count: number }>(
      'insert into public.daily_scores (day, answers, tiers) values ($1, $2, $3) returning score, correct_count',
      [today, picks, tiers],
    );

  it('scores an attempt on the server exactly as the client does', async () => {
    const outcomes = picks.reduce<Outcome[]>((all, pickedId, i) => {
      const slap = { answerId: answers[i]!, pickedId, tier: tiers[i]! };
      return [...all, scoreSlap(slap, all.at(-1)?.streak ?? 0)];
    }, []);
    const { rows } = await as('authenticated', 'alice', insertScore);
    expect(rows[0]).toEqual({ score: totalScore(outcomes), correct_count: 9 });
  });

  it('refuses a second attempt, a client-supplied score and a signed-out insert', async () => {
    await expect(as('authenticated', 'alice', insertScore)).rejects.toThrow(/unique/);
    await expect(as('authenticated', 'bob', () =>
      db.query('insert into public.daily_scores (day, answers, tiers, score) values ($1, $2, $3, 99999)', [today, picks, tiers]),
    )).rejects.toThrow(/permission denied/);
    await expect(as('anon', null, insertScore)).rejects.toThrow(/permission denied/);
  });

  it('keeps notebooks private to their owner', async () => {
    const upsert = `insert into public.user_mistakes (service_id, mistakes) values ('sqs', 2)
      on conflict (user_id, service_id) do update set service_id = excluded.service_id, mistakes = excluded.mistakes`;
    await as('authenticated', 'alice', () => db.exec(upsert));
    await as('authenticated', 'alice', () => db.exec(upsert));
    const count = async () => (await db.query('select * from public.user_mistakes')).rows.length;
    expect(await as('authenticated', 'alice', count)).toBe(1);
    expect(await as('authenticated', 'bob', count)).toBe(0);
    await expect(as('authenticated', 'bob', () =>
      db.exec(`insert into public.user_mistakes (user_id, service_id) values ('alice', 'sns')`),
    )).rejects.toThrow(/row-level security/);
    await expect(as('anon', null, count)).rejects.toThrow(/permission denied/);
  });

  it('shares only public decks and rejects unknown services', async () => {
    await as('authenticated', 'alice', () => db.exec(`
      insert into public.custom_decks (title, service_ids, is_public)
      values ('Shared', '{sqs,sns}', true), ('Mine', '{s3,ebs}', false)`));
    const titles = async () =>
      (await db.query<{ title: string }>('select title from public.custom_decks order by title')).rows.map((r) => r.title);
    expect(await as('anon', null, titles)).toEqual(['Shared']);
    expect(await as('authenticated', 'bob', titles)).toEqual(['Shared']);
    expect(await as('authenticated', 'alice', titles)).toEqual(['Mine', 'Shared']);
    await expect(as('authenticated', 'alice', () =>
      db.exec(`insert into public.custom_decks (title, service_ids) values ('Bad', '{sqs,nope}')`),
    )).rejects.toThrow(/check constraint/);
  });
});
