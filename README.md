# SocialPilot AI

**AI-powered social media content & publishing automation platform** — from a one-line campaign brief to a compliant, human-approved post published to Facebook and Instagram through a durable background queue.

Built for the RUDRA Omniverse technical assessment with a production-shaped architecture: typed AI pipeline, deterministic compliance guardrail, explicit approval gate, Redis/BullMQ workers, retries with exponential backoff, idempotent publishing, full audit trail, and a polished animated dashboard.

> **Live demo credentials** — `demo@socialpilot.ai` / `demo1234`
> The app runs **fully without any AI key** thanks to a deterministic demo model, and publishing uses a clearly labelled mock Meta-compatible provider. Everything else (queue, retries, idempotency, approvals, audit) is real.

---

## Table of contents

- [What it does](#what-it-does)
- [Feature highlights](#feature-highlights)
- [Architecture](#architecture)
- [Post lifecycle](#post-lifecycle)
- [AI orchestration pipeline](#ai-orchestration-pipeline)
- [Compliance guardrail](#compliance-guardrail)
- [Reliability & idempotency](#reliability--idempotency)
- [Tech stack](#tech-stack)
- [Getting started](#getting-started)
- [Environment variables](#environment-variables)
- [Deployment](#deployment)
- [API reference](#api-reference)
- [Testing](#testing)
- [Project structure](#project-structure)
- [Design notes](#design-notes)
- [Limitations & next steps](#limitations--next-steps)

---

## What it does

1. **Generate** — describe a topic, audience, tone and platforms. The AI pipeline produces a caption, hashtags, CTA and image prompt, validates it, repairs risky claims, and scores it.
2. **Review** — content is locked until a human explicitly approves it. Reviewers see the compliance report, quality breakdown and platform preview before deciding.
3. **Publish** — approval creates one idempotent job per platform and enqueues them in Redis/BullMQ. The worker publishes with retries, exponential backoff and stale-job recovery.
4. **Observe** — the dashboard and job monitor show live pipeline state, per-attempt logs, provider references and a permanent audit trail.

## Feature highlights

| Area | What's included |
| --- | --- |
| **AI generation** | Multi-provider adapter (OpenAI, Groq, OpenRouter, Gemini, Anthropic), deterministic local fallback, repair loop, quality scoring, prompt versioning, regeneration |
| **Validation** | 10 rule families: guarantees, medical/financial claims, superlatives, fake scarcity, engagement bait, misleading pricing, contact spam, caps/punctuation, platform limits, banned phrases |
| **Approval workflow** | Submit → approve/reject → schedule/publish now, reviewer notes, rejection reasons, re-approval after edits, worker-side approval enforcement |
| **Publishing** | Facebook + Instagram, mock Meta-compatible provider, simulated latency & failures, provider references, per-platform status |
| **Queue** | BullMQ worker, delayed jobs, 4 attempts, 5s → 15s → 45s → 2m backoff with jitter, atomic claiming, stale PROCESSING recovery, DB scheduler fallback when Redis is unavailable |
| **Idempotency** | Unique `[postId, platform]` DB constraint + unique idempotency key + provider-side dedupe cache — retries can never double-publish |
| **UX** | Dark glass UI, motion transitions, animated pipeline trace, phone previews, skeleton loaders, toasts, keyboard-friendly modals, responsive layouts |
| **Ops** | `/api/health`, worker heartbeat, job attempt logs, Docker + Compose, Render/Railway configs, serverless cron endpoint |

---

## Architecture

```mermaid
flowchart LR
  U[Browser<br/>Next.js App Router] -->|REST + JWT cookie| API[Next.js API routes]
  API --> PG[(PostgreSQL<br/>Prisma)]
  API -->|approve| Q[[Redis / BullMQ]]
  Q --> W[Worker process]
  W --> PG
  W --> P[Mock Meta provider<br/>FB + IG]
  API --> AI[AI provider adapter]
  AI -.no key / failure.-> M[Deterministic demo model]
  W -->|heartbeat| PG
  API -->|health, dashboard| PG
```

- **Web** — Next.js 15 App Router, React 19, TypeScript, Tailwind CSS v4.
- **API** — route handlers with a consistent `{ data }` / `{ error }` envelope, Zod validation, JWT sessions in an httpOnly cookie.
- **Database** — PostgreSQL via Prisma 6. Every post, version, approval event, job and log line is persisted.
- **Queue** — BullMQ on Redis. Jobs are delayed for scheduled posts, retried with backoff, and reclaimed if a worker dies mid-publish.
- **Fallback** — if `REDIS_URL` is empty or Redis is down, the worker still dispatches due jobs from PostgreSQL every `WORKER_POLL_MS`. The demo never gets stuck.
- **Single or split process** — `npm run start:all` runs web + worker together (ideal for free tiers); `docker compose` runs dedicated `web` and `worker` services.

## Post lifecycle

```mermaid
stateDiagram-v2
  [*] --> DRAFT
  DRAFT --> PENDING_APPROVAL: submit
  PENDING_APPROVAL --> APPROVED: approve
  PENDING_APPROVAL --> REJECTED: reject
  REJECTED --> PENDING_APPROVAL: resubmit
  APPROVED --> SCHEDULED: approve (future time)
  APPROVED --> QUEUED: approve (now)
  SCHEDULED --> QUEUED: due
  QUEUED --> PROCESSING
  PROCESSING --> PUBLISHED: all jobs ok
  PROCESSING --> PARTIALLY_PUBLISHED: mixed
  PROCESSING --> FAILED: all jobs failed
  FAILED --> QUEUED: retry
  PARTIALLY_PUBLISHED --> QUEUED: retry failed
  DRAFT --> CANCELLED
  APPROVED --> CANCELLED
  SCHEDULED --> CANCELLED
  QUEUED --> CANCELLED
  PUBLISHED --> [*]
  CANCELLED --> [*]
```

**Hard rule:** a post cannot enter `QUEUED`/`SCHEDULED` without `approvedAt` + `approvedBy`, and the worker re-checks the approval record before calling the provider. Editing content after approval invalidates the approval, cancels jobs and returns the post to `DRAFT`.

## AI orchestration pipeline

A typed, LangGraph-equivalent state machine (`src/lib/ai/pipeline.ts`):

```text
brief → draft → compliance → repair? → finalize → score
```

- **brief** — normalises brand profile, audience, tone, platforms, banned phrases.
- **draft** — calls the configured provider or the deterministic demo model.
- **compliance** — runs the same guardrail used by the UI and API.
- **repair** — if high-severity issues remain, applies a deterministic rewrite and re-validates.
- **finalize** — trims to platform limits, normalises hashtags, sets CTA.
- **score** — clarity, engagement, brand safety and platform fit.

Every step is recorded with latency in `generationMeta`, surfaced in the UI as a generation trace and stored with the post version.

### Providers

`AI_PROVIDER=auto` detects `OPENAI_API_KEY`, `GROQ_API_KEY`, `OPENROUTER_API_KEY`, `GEMINI_API_KEY` or `ANTHROPIC_API_KEY`. With no key, or if the provider errors/times out, the pipeline falls back to the local demo model instead of failing the request.

## Compliance guardrail

`src/lib/compliance.ts` is shared by client and server so the preview the reviewer sees is exactly what the API enforces.

| Severity | Examples | Effect |
| --- | --- | --- |
| **High** | absolute guarantees (`100%`, `guaranteed`), medical cures, financial promises, workspace banned phrases | Blocks submission/approval |
| **Medium** | fake scarcity, engagement bait, misleading pricing, excessive hashtags | Warns, lowers score |
| **Low** | weak hook, few hashtags, near-limit caption, emoji density | Quality suggestions |

The **Auto-fix** action applies a deterministic, no-LLM repair: softens absolutes, removes banned phrases, strips fake urgency and normalises hashtags. It re-runs validation immediately.

## Reliability & idempotency

- **Retries** — `nextRetryDelay()` uses `base × 3^(attempt-1)` capped at 2 minutes with ±20% jitter (5s → 15s → 45s → 2m). Max 4 attempts.
- **Atomic claim** — a job is moved to `PROCESSING` with a conditional update, so two workers cannot process it simultaneously.
- **Stale recovery** — jobs stuck in `PROCESSING` for more than 5 minutes are reclaimed by the sweep.
- **DB fallback** — if Redis is absent/unreachable, due `SCHEDULED`/`QUEUED` jobs are still claimed and run by the worker loop.
- **Idempotency** — three layers:
  1. unique DB constraint on `[postId, platform]`,
  2. unique `idempotencyKey` (`sp-<postId>-<platform>`),
  3. in-process provider cache returning the original `providerRef` with `deduplicated: true`.
- **Safe concurrency** — overlapping sweeps are harmless: each job is claimed with a conditional `updateMany`, so exactly one runner wins.
- **Audit** — `ApprovalEvent` and `JobLog` rows record who did what, when, and every attempt's outcome.

## Tech stack

| Layer | Choice |
| --- | --- |
| Framework | Next.js 15.5 (App Router) · React 19 · TypeScript 5.7 |
| Styling | Tailwind CSS v4, custom design tokens, `motion`, `lucide-react`, `sonner` |
| Data | PostgreSQL 16 · Prisma 6 |
| Queue | Redis 7 · BullMQ 5 · ioredis |
| Validation | Zod 3 |
| Auth | `jose` JWT in httpOnly cookie · `bcryptjs` hashing |
| Data fetching | SWR with live refresh |
| Tests | Vitest (unit) |
| Deploy | Docker multi-stage · docker compose · Render · Railway |

---

## Getting started

### Prerequisites

- Node.js **20+** (22 recommended)
- PostgreSQL 16+
- Redis 7+ *(optional — the DB scheduler fallback works without it)*

### Deploy to Render (one click)

[![Deploy to Render](https://render.com/images/deploy-to-render-button.svg)](https://render.com/deploy?repo=https://github.com/baishnvi/socialsync-ai)

The blueprint provisions a managed PostgreSQL, applies migrations, seeds the demo workspace and runs web + worker in a single service. No environment variables are required — add `AI_API_KEY` only if you want live model calls instead of the built-in demo model.

### Option A — Docker Compose (recommended for local)

```bash
cp .env.example .env          # optional: set AUTH_SECRET / AI_API_KEY
docker compose up --build
```

Open <http://localhost:3000>. The container entrypoint runs `prisma migrate deploy` and seeds the demo workspace (`SEED_DATABASE=true` on the web service). The `worker` service is started separately and shares the same image.

### Option B — Local development

```bash
# 1. Install
npm install

# 2. Start PostgreSQL (+ optional Redis)
#    No Docker on this machine? Use the bundled local PostgreSQL — it needs
#    no system install and stores data in .localdb/:
npm run db:local        # terminal 1, keep it running

#    Prefer Docker for the services?
docker compose up -d postgres redis
# If ports 5432/6379 are already in use on your machine:
# POSTGRES_PORT=5544 REDIS_PORT=6382 docker compose up -d postgres redis
# ...then point DATABASE_URL / REDIS_URL at those ports.

#    Redis is optional: leave REDIS_URL empty and the app uses its built-in
#    database scheduler (same retries, same audit trail).

# 3. Configure
cp .env.example .env
#    edit DATABASE_URL / REDIS_URL / AUTH_SECRET if needed

# 4. Schema + demo data
npm run db:migrate      # or: npx prisma migrate dev
npm run db:seed

# 5. Run web + worker (two terminals)
npm run dev
npm run worker
```

Or run everything in one process:

```bash
npm run build
npm run start:all       # web + in-process worker
```

### Demo account

| Role | Email | Password |
| --- | --- | --- |
| Owner | `demo@socialpilot.ai` | `demo1234` |
| Reviewer | `priya@socialpilot.ai` | `demo1234` |

The seed contains posts in every state — drafts, pending approvals, scheduled, published, a partial failure, a hard failure and a rejected post with compliance violations — so the dashboard and job monitor are populated immediately.

### Useful scripts

```bash
npm run dev            # Next dev server (port 3000)
npm run worker         # BullMQ worker + DB scheduler
npm run build          # prisma generate + next build
npm run start:all      # production web + embedded worker
npm run db:migrate     # apply migrations
npm run db:local       # local PostgreSQL, no Docker (data in .localdb/)
npm run db:seed        # idempotent demo data
npm test               # Vitest unit suite
npm run typecheck      # tsc --noEmit
```

---

## Environment variables

| Variable | Required | Default | Purpose |
| --- | --- | --- | --- |
| `DATABASE_URL` | ✅ | — | PostgreSQL connection string |
| `AUTH_SECRET` | ✅ (prod) | dev fallback | JWT signing secret (`openssl rand -base64 48`) |
| `REDIS_URL` | — | empty | BullMQ connection; empty = DB scheduler fallback |
| `AI_PROVIDER` | — | `auto` | `auto` / `openai` / `groq` / `openrouter` / `gemini` / `anthropic` / `mock` |
| `AI_API_KEY` | — | empty | Key for the chosen provider |
| `OPENAI_API_KEY` etc. | — | empty | Auto-detected provider keys |
| `AI_MODEL` | — | provider default | Model override |
| `AI_BASE_URL` | — | provider default | OpenAI-compatible base URL |
| `AI_TIMEOUT_MS` | — | `30000` | Provider timeout before fallback |
| `MOCK_FAILURE_RATE` | — | `0.15` | Simulated provider failure probability |
| `WORKER_POLL_MS` | — | `8000` | DB scheduler sweep interval |
| `WORKER_CONCURRENCY` | — | `3` | BullMQ worker concurrency |
| `WORKER_IN_PROCESS` | — | `false` | Start the worker inside `start:all` |
| `SEED_DATABASE` | — | `false` | Run the idempotent seed on container start |
| `CRON_SECRET` | — | empty | Protects `/api/cron/dispatch` |
| `NEXT_PUBLIC_APP_NAME` | — | `SocialPilot AI` | Display name |

Compose-only (host port overrides, not read by the app): `POSTGRES_PORT` (default `5432`) and `REDIS_PORT` (default `6379`).

---

## Deployment

### Render (single container + managed Postgres/Redis)

1. Push the repo to GitHub.
2. Create a **PostgreSQL** instance (Render, Neon or Supabase) and a **Redis** instance (Render Key Value or Upstash).
3. Create a **Web Service** from the repo:
   - Runtime: **Docker**
   - Health check path: `/api/health`
   - Env: `DATABASE_URL`, `REDIS_URL`, `AUTH_SECRET`, `SEED_DATABASE=true` (first deploy), optionally `AI_API_KEY`.
4. Deploy. The entrypoint migrates and seeds automatically.

`render.yaml` is included for blueprint deploys. The container runs `start:all`, so no separate worker service is required. For split services, add a second service with command `npm run worker`.

### Railway

`railway.json` is included. Add the Postgres and Redis plugins, set `AUTH_SECRET`, and deploy — the Dockerfile handles the rest.

### Fly.io / VPS

```bash
fly launch --no-deploy
fly postgres create && fly postgres attach
fly redis create && fly secrets set REDIS_URL=...
fly secrets set AUTH_SECRET=$(openssl rand -base64 48)
fly deploy
```

Or on a VPS: `docker compose up -d` behind Caddy/Nginx.

### Vercel (serverless caveat)

The UI and API deploy fine, but BullMQ workers need a long-running process. Either:
- deploy the worker to Render/Railway/Fly pointed at the same DB + Redis, or
- call `GET /api/cron/dispatch?secret=$CRON_SECRET` from a scheduler every minute to run due jobs.

The protected cron endpoint runs the same dispatch/sweep, so jobs still advance on each scheduled tick if you can't host a worker.

---

## API reference

All responses use `{ "data": ... }` on success and `{ "error": { "message", "code", "details?" } }` on failure. Auth is a `sp_session` httpOnly cookie set by login/register.

| Method | Endpoint | Description |
| --- | --- | --- |
| `POST` | `/api/auth/register` | Create workspace + owner, set session |
| `POST` | `/api/auth/login` | Email/password login |
| `POST` | `/api/auth/logout` | Clear session |
| `GET` | `/api/auth/session` | Current user + workspace |
| `GET/PATCH` | `/api/workspace` | Brand profile, tone, hashtags, banned phrases, timezone |
| `POST` | `/api/ai/generate` | Run the generation pipeline |
| `GET/POST` | `/api/posts` | List (filters, search, pagination, counts) / create |
| `GET/PATCH/DELETE` | `/api/posts/[id]` | Detail / edit (invalidates approval) / delete drafts |
| `POST` | `/api/posts/[id]/submit` | Submit for approval |
| `POST` | `/api/posts/[id]/approve` | `{ mode: "now" \| "schedule", scheduledFor?, simulateFailure?, note? }` |
| `POST` | `/api/posts/[id]/reject` | `{ reason }` |
| `POST` | `/api/posts/[id]/cancel` | `{ reason? }` |
| `POST` | `/api/posts/[id]/retry` | Re-queue failed jobs |
| `POST` | `/api/posts/[id]/regenerate` | Regenerate content |
| `PUT` | `/api/posts/[id]/regenerate` | Apply deterministic compliance auto-fix |
| `GET` | `/api/jobs` | Job monitor: status/platform filters, counts, metrics |
| `GET` | `/api/jobs/[id]` | Job detail with attempt logs |
| `POST` | `/api/jobs/[id]/retry` | Retry a single job |
| `GET` | `/api/dashboard` | Counts, pipeline, volume, platforms, activity, health |
| `GET` | `/api/health` | DB latency, queue state, worker heartbeat, AI/publishing mode |
| `GET` | `/api/cron/dispatch` | Protected serverless tick (`?secret=`) |

Scheduled approvals require an ISO-8601 timestamp **with offset** (e.g. `2026-12-20T10:00:00+05:30`); the UI converts `datetime-local` values automatically.

---

## Testing

```bash
npm test
```

**40 unit tests across 5 suites:**

- `compliance.test.ts` — banned phrases, guarantees, medical claims, limits, auto-fix, scoring
- `post-machine.test.ts` — legal transitions, approval gating, aggregate status, backoff + jitter, status guards
- `ai-pipeline.test.ts` — deterministic output, nonce variation, full pipeline, automatic repair
- `provider.test.ts` — publish, idempotent replay, distinct posts, retryable failures
- `validation.test.ts` — timezone-offset scheduling, password/email rules, platform requirements, limits

Also run `npm run typecheck` and `npm run build` — both are clean, and the production build exercises Prisma generation and every route.

---

## Project structure

```text
prisma/
  schema.prisma            # Workspace, User, Post, Version, ApprovalEvent, Job, JobLog
  migrations/0001_init/    # SQL migration used by Docker entrypoint
  seed.ts                  # idempotent demo workspace across every state
src/
  app/
    (app)/                 # authenticated shell: dashboard, studio, posts, approvals, jobs, settings
    api/                   # REST route handlers
    login/, register/      # auth pages
    layout.tsx, page.tsx   # landing + providers
  components/
    marketing/ auth/ dashboard/ studio/ posts/ approvals/ jobs/ settings/
    ui/                    # button, card, form, badge, modal, feedback, motion, score
    brand.tsx, app-shell.tsx
  lib/
    ai/                    # providers, deterministic model, pipeline
    domain/post-machine.ts # pure state machine + retry math
    publishing/            # mock provider, runner, job actions
    compliance.ts          # shared guardrail
    queue.ts               # BullMQ + Redis + fallback
    post-service.ts        # lifecycle service
    auth.ts, api.ts, env.ts, validation.ts, status.ts, types.ts, client.ts
worker/index.ts            # BullMQ consumer + DB sweep + heartbeat
scripts/start-all.ts       # web + embedded worker
tests/unit/                # Vitest suites
Dockerfile, docker-compose.yml, render.yaml, railway.json
```

## Design notes

- **Midnight glass** palette (`#07070b`) with violet → fuchsia → cyan gradients, subtle grid/glow, rounded-2xl surfaces.
- **Motion with purpose** — page/stagger transitions, animated pipeline trace, collapsible job logs; `prefers-reduced-motion` respected.
- **Predictable states** — every status has a label, colour, icon and plain-English explanation; destructive actions confirm.
- **Accessible primitives** — visible focus rings, labelled forms, `aria-expanded` on disclosures, keyboard-dismissable modals.
- **No dead ends** — empty states link to the next action; skeletons on load; toasts for every mutation; errors surface inline with retry.

## Limitations & next steps

- **Publishing provider is a mock.** It is labelled as such in the UI, health endpoint and provider metadata. Real Meta Graph API publishing is isolated behind `publishToPlatform()` in `src/lib/publishing/provider.ts` — implement OAuth token storage and swap the function; the queue, retries and idempotency stay unchanged.
- **Single workspace per user** by design for the assessment. The schema already separates `Workspace` and `User` for multi-tenant expansion.
- **AI media generation** produces an image prompt, not an image. A media pipeline (e.g. an image model + object storage) is the natural next step.
- **Role checks** currently distinguish owner/reviewer labels; fine-grained permissions can be enforced in `requireApiSession`.

---

Built with care for the RUDRA Omniverse assessment. If you're reviewing the demo: start at **Dashboard → Approvals**, approve a post with *“Simulate a provider failure”* enabled, then watch the retries in **Jobs**.
