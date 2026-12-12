# Submission pack — RUDRA Omniverse technical assessment

Use this file to finish the three required deliverables: **live URL**, **GitHub repo**, **demo video**.

---

## 1. Deliverables checklist

| Deliverable | Status | Where |
| --- | --- | --- |
| Live deployed app | ⬜ deploy using `README.md` → Deployment | `<LIVE_URL>` |
| GitHub repository | ⬜ `git init` + push | `<REPO_URL>` |
| Demo video (3–5 min) | ⬜ record with the script below | `<VIDEO_URL>` |
| README with architecture/setup | ✅ | `README.md` |
| Automated tests | ✅ 40 unit tests | `npm test` |

### Publish the repo

```bash
git init
git add .
git commit -m "feat: SocialPilot AI — AI content, approval & publishing platform"
git branch -M main
git remote add origin https://github.com/<you>/socialpilot-ai.git
git push -u origin main
```

> `.env` is ignored. Never commit real keys; `.env.example` documents every variable.

---

## 2. 5-minute demo video script

**0:00–0:30 — Landing page**
- Open the deployed URL. Point out the animated hero, pipeline diagram and “demo credentials” block.
- Click **Open the live demo** (one-click login).

**0:30–1:10 — Dashboard**
- Show post counts, pipeline distribution, publishing volume, platform split, worker/queue health, recent activity.
- Mention: worker heartbeat < 90s = online; live SWR refresh.

**1:10–2:30 — Studio (AI generation)**
- Enter topic: *“Our monsoon single-origin from Chikmagalur”*, audience, tone, select Instagram + Facebook.
- Generate. Let the animated pipeline trace run (brief → draft → compliance → repair → finalize → score).
- Show quality ring, compliance issues, hashtags, CTA, phone preview.
- Edit the caption to include **“guaranteed results, 100% risk-free”** → show blocking issues, then click **Auto-fix**.
- Save draft → **Submit for approval**.

**2:30–3:30 — Approvals (human gate)**
- Open **Approvals**. Select the post. Show score, guardrails, platform preview.
- Approve with **Simulate a provider failure** enabled → *Approve & queue*.
- Explain: nothing publishes without this approval; the worker re-checks it.

**3:30–4:20 — Jobs monitor (reliability)**
- Open **Jobs**. Show the failed first attempt, retry backoff, eventual success, attempt logs, idempotency keys and provider references.
- Refresh to show status transitioning Queued → Processing → Published (or Partially published).
- Mention: atomic claims, stale recovery, DB fallback, 3-layer idempotency.

**4:20–5:00 — Post detail + settings**
- Open the published post: audit trail (who approved, every attempt), versions, immutable published state.
- Settings: brand profile, banned phrases, timezone, AI runtime (demo vs live), provider info.
- Close on the architecture section / `/api/health`.

**Optional 20s:** open a scheduled post to show delayed queue behaviour.

---

## 3. Evaluation mapping

| Requirement | Implementation |
| --- | --- |
| React/Next.js + TypeScript | Next.js 15 App Router, React 19, strict TS |
| PostgreSQL | Prisma 6 schema + migration, seeded demo workspace |
| Redis / BullMQ background jobs | BullMQ queue + worker + DB scheduler fallback |
| AI orchestration | Typed multi-step pipeline, multi-provider adapter, deterministic fallback, repair loop |
| AI content generation | Caption, hashtags, CTA, image prompt, tone/platform/audience controls |
| Validation of claims | 10 rule families + workspace banned phrases; blocks approval |
| Approval workflow | Submit → approve/reject → schedule/now, notes, re-approval on edit, worker guard |
| Publishing FB + IG | Mock Meta-compatible provider, per-platform jobs, provider refs |
| Background jobs & retries | 4 attempts, 5s/15s/45s/2m backoff + jitter, stale recovery |
| Idempotency | DB unique `[postId, platform]`, unique key, provider dedupe |
| Statuses | Queued, Scheduled, Processing, Published, Failed (+ partial/cancelled/rejected) |
| Dashboard | Live stats, pipeline, volume chart, activity, health |
| Env vars | `.env.example` + typed `env.ts` |
| Docker | Multi-stage Dockerfile, Compose (web + worker + PG + Redis) |
| Tests | 40 Vitest unit tests |
| Animations / polish | Motion transitions, pipeline trace, phone previews, skeletons, toasts |

---

## 4. Email draft

**Subject:** RUDRA Omniverse — AI Social Media Content & Publishing Platform (Live Demo + Repo)

Hi RUDRA Omniverse team,

Please find my submission for the AI-powered social media content and publishing automation assessment.

- **Live app:** `<LIVE_URL>`
- **GitHub repository:** `<REPO_URL>`
- **Demo video:** `<VIDEO_URL>`

**Demo login:** `demo@socialpilot.ai` / `demo1234`

**What it does**
A campaign brief becomes a compliant, human-approved post published to Facebook and Instagram. The AI pipeline drafts, validates and repairs content; a deterministic guardrail blocks unsupported claims; approval is mandatory and audited; publishing runs through Redis/BullMQ with exponential-backoff retries, stale-job recovery and three layers of idempotency.

**Stack**
Next.js 15 + React 19 + TypeScript, PostgreSQL + Prisma, Redis + BullMQ, Zod, JWT auth, Tailwind CSS v4, Docker.

**Notes**
- The app is fully functional without any AI key (deterministic demo model), and publishes through a clearly labelled mock Meta-compatible provider. Real Graph API publishing is isolated behind one function.
- `README.md` covers architecture, local setup, deployment (Render/Railway/Fly), API reference and the reliability model.
- 40 unit tests: `npm test`. Typecheck and production build are clean.

Happy to walk through any design decision or extend the integration.

Best regards,
`<Your name>`
`<Phone>` · `<Email>`

---

## 5. Pre-submission smoke checklist

- [ ] `npm test` → 40 passed
- [ ] `npm run typecheck` → clean
- [ ] `npm run build` → clean
- [ ] `docker compose up --build` → app on `:3000`, worker online in dashboard
- [ ] Login with demo account
- [ ] Generate → submit → approve (with simulated failure) → retry → published
- [ ] `/api/health` → `status: "ok"`
- [ ] Mobile viewport check (390px): sidebar collapses, cards stack, modals scroll
- [ ] Set `AUTH_SECRET` to a random value in production
- [ ] `SEED_DATABASE=false` after the first deploy (optional)
