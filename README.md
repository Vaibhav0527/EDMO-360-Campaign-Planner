# EDMO 360 Campaign Planner — Connected University

An enterprise human-in-the-loop enrollment campaign planner for the fictional institution **Connected University** (`@connected.example.edu`). Marketing teams turn an event brief into channel recommendations, compliant ad copy, a landing page, and a registration form—with server-enforced approvals, compliance checks, simulated launch, and an immutable audit log.

---

## Quick Setup (5 Commands)

```bash
pnpm install
cp .env.example .env          # Add Supabase DATABASE_URL, DIRECT_URL, and AUTH_SECRET
pnpm db:migrate
pnpm db:seed
pnpm dev
```

Demo accounts (fictional `@connected.example.edu` addresses):
- **Marketing (`MARKETING` — full planner access):** `maya.chen@connected.example.edu` / `Marketing@2026!`
- **Admissions (`ADMISSIONS` — blocked in UI & APIs):** `alex.rivera@connected.example.edu` / `Admissions@2026!`

---

## Architecture Sketch

```text
Browser (Light-Mode Next.js App Router UI)
   │
   ▼
src/proxy.ts (Node.js Auth.js JWT boundary + Cache-Control: no-store)
   │
   ▼
API Route Handlers (src/app/api/**) ──▶ requireMarketingUser() (401 / 403)
   │
   ├── CampaignPlannerService   (Briefs, Deterministic Recommendations, Plan Approval)
   ├── AssetService             (GenerationProvider -> Template / Gemini, AssetVersion)
   ├── ComplianceService        (Deterministic limits, prohibited claims, email consent)
   ├── LaunchService            (Idempotent SIMULATED_LIVE launch + readiness gate)
   └── ChatPlannerService       (Plain-language commands with explicit Confirm gates)
   │
   ▼
Prisma ORM (src/lib/db/prisma.ts) ──▶ PostgreSQL (Supabase)
```

---

## Data Model

- **`User`**: `MARKETING` or `ADMISSIONS` role with `bcryptjs` `passwordHash`.
- **`EventBrief`**: Event type, program, title, date/time, timezone, audience, registration goal, paid budget, and `WorkflowState` (`BRIEF_DRAFT` → `RECOMMENDATIONS_READY` → `PLAN_APPROVED` → `DRAFTS_IN_REVIEW` → `READY_TO_LAUNCH` → `LAUNCHED`).
- **`CampaignRecommendation`**: 4–6 contextual channel options (`META`, `LINKEDIN`, `GOOGLE_SEARCH`, `RETARGETING`, `ORGANIC`, `EMAIL`) with editable budget, fictional assumed CPR, and `floor(budget / CPR)` estimated registrations.
- **`CampaignPlan` & `CampaignPlanSelection`**: Approved channel mix and budget snapshot.
- **`CampaignAsset` & `AssetVersion`**: Individual channel ad copy + 1 shared landing page + 1 shared registration form, with immutable version history and compliance results.
- **`ApprovalRecord`**, **`LaunchRecord`** (`SIMULATED_LIVE`), and **`AuditLog`** (append-only actor, role, timestamp, action, entity, and metadata).

---

## Key Engineering Decisions

1. **Server-Enforced Gates & Authoritative Role Lookup:** `requireMarketingUser()` re-fetches the user from PostgreSQL by session ID rather than trusting client headers or stale role claims. Plan approvals, compliance checks, and launch readiness are all revalidated server-side inside transactions.
2. **Deterministic Compliance Engine:** `evaluateAssetCompliance` enforces channel character limits (Google Search headline ≤ 30, description ≤ 90), prohibited admission/employment/salary guarantees, and explicit email-consent fields offline without relying on an LLM.
3. **Pluggable Generation Provider:** `GenerationProvider` supports both `TemplateGenerationProvider` (offline default) and `GeminiGenerationProvider` (optional, server-side `GEMINI_API_KEY` with timeout and Zod schema validation).
4. **Optimistic Concurrency & Idempotent Launch:** `claimBrief` (`updateMany` on `updatedAt`) prevents stale overwrites, and `launchCampaign` handles duplicate launch requests idempotently.

---

## What We Would Build Next

- Scheduled/webhook CRM sync for real registrant leads after simulated launch.
- Multi-reviewer approval chains (e.g., Legal + Brand sign-off) before `READY_TO_LAUNCH`.
- Automated accessibility & contrast CI checks across all workspace routes.

---

## AI Coding Tools Usage

AI coding assistance was used to scaffold the Next.js/Prisma boilerplate, generate deterministic unit and Playwright E2E test suites, and iterate on responsive UI components. All database schemas, state-machine transitions, compliance rules, and server-side security boundaries were reviewed and verified with automated tests (`pnpm test`, `pnpm test:e2e`, `pnpm lint`, `pnpm typecheck`, and `pnpm build`).
