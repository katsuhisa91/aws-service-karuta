-- AWS Service Karuta: daily scores, mistake notebook, custom decks, and server-side answer checks.
-- Never edit this file once an environment has applied it; add a new migration instead.

-- ---------------------------------------------------------------------------
-- Daily deck, derived exactly as in src/lib/rng.ts and src/lib/deck.ts.
-- The helpers live in `private`, which the Data API does not serve. They read no
-- tables, so nothing here needs SECURITY DEFINER.
-- ---------------------------------------------------------------------------
create schema private;

create function private.karuta_service_ids() returns text[]
  language sql immutable set search_path = ''
as $$
  select array[
    'sqs', 'sns', 'eventbridge', 'kinesis-data-streams', 'step-functions',
    'lambda', 'ecs', 'fargate', 'ec2', 'app-runner', 'batch',
    'alb', 'nlb', 'api-gateway', 'cloudfront', 'route53', 'vpc',
    's3', 'ebs', 'efs', 'dynamodb', 'rds', 'aurora', 'elasticache', 'opensearch',
    'iam', 'cognito', 'kms', 'secrets-manager', 'waf', 'guardduty', 'cloudwatch', 'cloudtrail', 'xray',
    'athena', 'glue', 'redshift', 'bedrock', 'sagemaker'
  ]::text[]
$$;

-- FNV-1a (32-bit) followed by the murmur3 finalizer.
create function private.karuta_hash(p_input text) returns bigint
  language plpgsql immutable strict set search_path = ''
as $$
declare
  v_bytes bytea := convert_to(p_input, 'UTF8');
  h bigint := 2166136261;
begin
  for i in 0 .. length(v_bytes) - 1 loop
    h := ((h # get_byte(v_bytes, i)) * 16777619) % 4294967296;
  end loop;
  h := h # (h >> 16);
  h := ((h::numeric * 2246822507) % 4294967296)::bigint;
  h := h # (h >> 13);
  h := ((h::numeric * 3266489909) % 4294967296)::bigint;
  return h # (h >> 16);
end
$$;

create function private.daily_answers(p_day date) returns text[]
  language sql immutable strict set search_path = ''
as $$
  select array_agg(ranked.id order by ranked.h, ranked.id collate "C")
  from (
    select s.id, private.karuta_hash(to_char(p_day, 'YYYY-MM-DD') || ':' || s.id) as h
    from unnest(private.karuta_service_ids()) as s(id)
    order by h, s.id collate "C"
    limit 10
  ) as ranked
$$;

-- True or false for one slap. Null for a position outside 1-10 or a day that has not
-- started in UTC, so the function cannot be used to look up tomorrow's deck.
create function public.check_daily_answer(p_day date, p_position integer, p_service_id text)
  returns boolean
  language sql stable set search_path = ''
as $$
  select case
    when p_position between 1 and 10 and p_day <= (now() at time zone 'utc')::date
      then (private.daily_answers(p_day))[p_position] = p_service_id
  end
$$;

-- ---------------------------------------------------------------------------
-- daily_scores: one attempt per user per day. Clients send picks and tiers only;
-- a trigger works out the score, so a client cannot simply submit a total.
-- ---------------------------------------------------------------------------
create table public.daily_scores (
  id            bigint generated always as identity primary key,
  user_id       text not null default auth.uid() references auth."user"(id) on delete cascade,
  day           date not null,
  answers       text[] not null,
  tiers         smallint[] not null,
  score         integer not null default 0,
  correct_count smallint not null default 0,
  created_at    timestamptz not null default now(),
  unique (user_id, day)
);

create function private.score_daily_attempt() returns trigger
  language plpgsql set search_path = ''
as $$
declare
  v_today date := (now() at time zone 'utc')::date;
  v_deck text[];
  v_streak integer := 0;
begin
  -- Yesterday is accepted for rounds that were in progress at the 00:00 UTC rollover.
  if new.day is null or new.day not between v_today - 1 and v_today then
    raise exception 'daily scores are accepted for the current day only' using errcode = '22023';
  end if;
  if cardinality(new.answers) is distinct from 10
     or cardinality(new.tiers) is distinct from 10
     or array_position(new.answers, null) is not null
     or array_position(new.tiers, null) is not null
     or not new.tiers <@ array[1, 2, 3]::smallint[]
     or not new.answers <@ private.karuta_service_ids() then
    raise exception 'a daily attempt needs ten known services and ten tiers from 1 to 3' using errcode = '22023';
  end if;

  v_deck := private.daily_answers(new.day);
  new.score := 0;
  new.correct_count := 0;
  for i in 1 .. 10 loop
    if new.answers[i] = v_deck[i] then
      v_streak := v_streak + 1;
      new.correct_count := new.correct_count + 1;
      new.score := new.score + (4 - new.tiers[i]) * 100 + least((v_streak - 1) * 20, 100);
    else
      v_streak := 0;
    end if;
  end loop;
  return new;
end
$$;

create trigger daily_scores_score
  before insert on public.daily_scores
  for each row execute function private.score_daily_attempt();

alter table public.daily_scores enable row level security;

create policy "daily_scores_select_own" on public.daily_scores for select
  to authenticated using ((select auth.uid()) = user_id);
create policy "daily_scores_insert_own" on public.daily_scores for insert
  to authenticated with check ((select auth.uid()) = user_id);

-- No update or delete: the first attempt of the day stands.
grant select on public.daily_scores to authenticated;
grant insert (day, answers, tiers) on public.daily_scores to authenticated;

-- ---------------------------------------------------------------------------
-- user_mistakes: the spaced-repetition notebook, one row per user and service.
-- ---------------------------------------------------------------------------
create table public.user_mistakes (
  id            bigint generated always as identity primary key,
  user_id       text not null default auth.uid() references auth."user"(id) on delete cascade,
  service_id    text not null check (service_id = any (private.karuta_service_ids())),
  mistakes      integer not null default 0 check (mistakes >= 0),
  correct       integer not null default 0 check (correct >= 0),
  box           smallint not null default 1 check (box between 1 and 5),
  ease          numeric(4, 2) not null default 2.5 check (ease >= 1.3),
  interval_days integer not null default 0 check (interval_days >= 0),
  due           date not null default current_date,
  last_missed   date not null default current_date,
  confusions    jsonb not null default '{}'::jsonb check (jsonb_typeof(confusions) = 'object'),
  unique (user_id, service_id)
);

alter table public.user_mistakes enable row level security;

create policy "user_mistakes_select_own" on public.user_mistakes for select
  to authenticated using ((select auth.uid()) = user_id);
create policy "user_mistakes_insert_own" on public.user_mistakes for insert
  to authenticated with check ((select auth.uid()) = user_id);
create policy "user_mistakes_update_own" on public.user_mistakes for update
  to authenticated using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
create policy "user_mistakes_delete_own" on public.user_mistakes for delete
  to authenticated using ((select auth.uid()) = user_id);

grant select, insert, update, delete on public.user_mistakes to authenticated;

-- ---------------------------------------------------------------------------
-- custom_decks: decks a user assembles; public ones are readable by everyone.
-- ---------------------------------------------------------------------------
create table public.custom_decks (
  id          uuid primary key default gen_random_uuid(),
  user_id     text not null default auth.uid() references auth."user"(id) on delete cascade,
  title       text not null check (char_length(title) between 1 and 80),
  service_ids text[] not null check (
    cardinality(service_ids) between 2 and 39
    and array_position(service_ids, null) is null
    and service_ids <@ private.karuta_service_ids()
  ),
  is_public   boolean not null default false,
  created_at  timestamptz not null default now()
);

create index custom_decks_user_id_idx on public.custom_decks (user_id);

alter table public.custom_decks enable row level security;

create policy "custom_decks_select_public_or_own" on public.custom_decks for select
  to anon, authenticated using (is_public or (select auth.uid()) = user_id);
create policy "custom_decks_insert_own" on public.custom_decks for insert
  to authenticated with check ((select auth.uid()) = user_id);
create policy "custom_decks_update_own" on public.custom_decks for update
  to authenticated using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
create policy "custom_decks_delete_own" on public.custom_decks for delete
  to authenticated using ((select auth.uid()) = user_id);

-- Column grants keep user_id out of anonymous responses for public decks.
grant select (id, title, service_ids, is_public, created_at) on public.custom_decks to anon;
grant select, insert, update, delete on public.custom_decks to authenticated;

-- ---------------------------------------------------------------------------
-- Function access. The private helpers are callable by the public function, the
-- trigger and the check constraints above, but not over the Data API.
-- ---------------------------------------------------------------------------
revoke execute on all functions in schema private from public;
revoke execute on function public.check_daily_answer(date, integer, text) from public;

grant usage on schema private to anon, authenticated;
grant execute on function private.karuta_service_ids(), private.karuta_hash(text), private.daily_answers(date)
  to anon, authenticated;
grant execute on function public.check_daily_answer(date, integer, text) to anon, authenticated;
