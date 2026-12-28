# AWS Service Karuta

**Hear the responsibility. Slap the right AWS service.** A bilingual (English / 日本語) card game for learning which AWS service owns which job, and why the lookalikes don't.

Built for the AWS Builder Center hackathon *Amplify Your Ideas* (`#workplace-efficiency`).

## Problem

AWS services are easy to list and hard to tell apart. SQS or SNS? ECS or Fargate? CloudWatch or CloudTrail? Picking the wrong one costs teams design-review time and rework, and flashcards that go from name to definition don't train the skill that matters at work: going from a **responsibility** to the **right service**.

## Solution

[Karuta](https://en.wikipedia.org/wiki/Karuta) is a Japanese card game. A reader recites a card, and players race to slap the matching one on the tatami. Here the reading card (読み札) describes an architectural responsibility without naming the service, and the cards on the board (取り札) are the services people confuse with it.

Every slap is followed by **"Why NOT the other cards?" (なぜ他の札じゃないの？)**, one line contrasting the two services.

## Features

- **Three-tier reading cards.** Responsibility (300 pts), operational behavior (200), decisive detail (100). Hints appear every 15 seconds or on demand, and the timer can be paused. Consecutive correct cards earn a combo bonus.
- **39 services, 7 decks.** Six families and an all-in-one mix. The board is filled with confusable services first.
- **Contrasts for every pair.** 87 hand-written comparisons cover every pair the cards mark as confusable. Any other pair gets a line built from both services' "when to pick" criteria.
- **Responsibility Comparison Matrix** after each round, for the services you met.
- **Mistake Notebook and review deck.** Leitner boxes with SM-2 ease scheduling bring missed cards back at growing intervals.
- **Daily Karuta.** Everyone gets the same 10 cards each UTC day, with a spoiler-free result to share.
- **Icon or text-only cards.** Text-only mode shows names and categories, which suits certification prep.
- **Read aloud** in either language through the Web Speech API, where the browser supports it.
- **Keyboard play.** `1`–`9` slap or compare, `Space`/`N` next hint, `P` pause, `Enter` next card.

## Architecture

```mermaid
flowchart LR
  subgraph Browser
    UI["React + TypeScript UI"] --> Logic["Game logic<br/>decks, scoring, daily seed, spaced repetition"]
    Logic --> LS[("localStorage<br/>guest mode")]
    UI --> Adapter["amplifyBackend.ts<br/>optional adapter"]
  end
  subgraph Amplify["AWS Amplify Gen 3"]
    CDN["Hosting + CDN<br/>dist/"]
    Auth["Sign-in"]
    API["Data API"] --> PG[("Postgres + RLS<br/>daily_scores, user_mistakes, custom_decks<br/>check_daily_answer()")]
  end
  CDN --> UI
  Adapter -.-> Auth
  Adapter -.-> API
```

- **Guest mode is the default.** Without backend variables the app makes no backend calls and keeps progress in `localStorage`.
- **With a backend,** signed-in players sync their notebook and store one score per day. The server checks daily answers.
- **The daily deck exists twice on purpose.** TypeScript and SQL derive it from the same hash, so `check_daily_answer` needs no answer table. A test runs the real migration in embedded Postgres and compares the two.
- **Scores are computed in the database.** Clients submit picks and hint tiers, and a trigger calculates the total. The hint tier itself is still reported by the client, and the answers ship in this open-source bundle, so treat scores as friendly rather than tamper-proof.
- `custom_decks` is ready in the schema and has no UI yet.

| Path | Contents |
|---|---|
| `src/data/` | Services, clues, contrasts and UI strings in both languages |
| `src/lib/` | Pure game logic, storage, speech, backend adapter, tests |
| `src/components/` | Screens |
| `migrations/` | Tables, grants, row level security, answer check |
| `amplify.jsonc` | Build, SPA fallback and backend settings |

## Cost: $0 on the Amplify Basic plan

The app is a static bundle with an optional small backend, and is designed to fit the free Basic plan. Allowances checked on 26 December 2026 against the [pricing documentation](https://docs.aws.amazon.com/amplify/latest/userguide/pricing.html):

| Monthly allowance | Basic ($0) |
|---|---|
| CDN requests | 1 million |
| Data transfer | 100 GB |
| Compute, including builds | 5 vCPU-hours, 400 GB-hours |
| Backend compute | 100 BCU-hours per backend |
| Database storage | up to 1 GB-month per branch |

Basic has no overage charges: a resource that uses up its allowance pauses instead. Backends on Basic also pause after 7 days without activity; the game then carries on with local progress only. Other AWS services, such as CloudWatch Logs beyond its free tier or a Route 53 hosted zone, are billed separately.

## Built with the AWS Agent Toolkit

The backend scaffold was written with the `aws-amplify` skill (v3) from the AWS Agent Toolkit, installed in Claude Code. Installation proof: [`docs/agent-toolkit-proof.txt`](docs/agent-toolkit-proof.txt).

What came from the skill:

- `spa_fallback` rather than a catch-all route, which would also answer requests for scripts and styles.
- `emailAndPassword` stated explicitly, because a custom `auth` block replaces the defaults whole.
- `text` owner columns, explicit grants, one policy per operation, and `(select auth.uid())` in policies.
- Mapping `AMPLIFY_BACKEND_URL` to a `VITE_` name at build time, since Amplify injects it without a public prefix.

## Local development and testing

Requires Node.js 22.12 or newer.

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # unit tests, including the migration in embedded Postgres
npm run build      # type-check and build to dist/
```

To work against the full local backend, you also need Docker and a recent AWS CLI:

```bash
aws amplifygen3 local run   # Postgres, sign-in, migrations and the dev server
```

To use a backend that is already deployed, copy `.env.example` to `.env.local` and fill in both values. That backend must list your dev server's origin in `trustedOrigins`.

## Deploy to Amplify Gen 3

```bash
npm run build                         # catch errors before uploading
aws amplifygen3 app list              # confirm your credentials
aws amplifygen3 deploy                # preview: creates the app and backend, applies migrations
aws amplifygen3 db lint --env preview # check row level security
aws amplifygen3 deploy -e production  # after checking the preview URL
```

The first deployment with a backend can wait in `Queued` for up to an hour while the database is created. Use the URL that `deploy` prints. For hosting only, remove the `backend` block from `amplify.jsonc` before the first deployment.

## Known issues

`npm audit` reports a high-severity advisory in `better-auth`, a dependency of the official Amplify client SDK, with no fix available as of 26 December 2026. It concerns [phone-number verification](https://github.com/advisories/GHSA-q747-mqgr-4gh7), which this app does not use. The SDK is left out of guest-mode builds.

## License and attribution

Code is released under the [MIT License](LICENSE), Copyright 2026 Katsuhisa Kitano. The license does not cover the AWS icons.

The files in `public/aws-icons/` are unmodified official [AWS Architecture Icons](https://aws.amazon.com/architecture/icons/).

AWS Architecture Icons are trademarks of Amazon Web Services, Inc. Unofficial educational app — not affiliated with or endorsed by AWS.
