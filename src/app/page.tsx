import { WORKFLOW_STATE_LABELS } from "@/lib/workflow/state-machine";

const WORKFLOW_STEPS = [
  { key: "BRIEF_DRAFT", step: "01", detail: "Event brief capture" },
  {
    key: "RECOMMENDATIONS_READY",
    step: "02",
    detail: "Channel mix, budgets & CPR projections",
  },
  {
    key: "PLAN_APPROVED",
    step: "03",
    detail: "Marketing plan sign-off gate",
  },
  {
    key: "DRAFTS_IN_REVIEW",
    step: "04",
    detail: "Ad copy, landing page, form & compliance checks",
  },
  {
    key: "READY_TO_LAUNCH",
    step: "05",
    detail: "All assets approved & verified",
  },
  {
    key: "LAUNCHED",
    step: "06",
    detail: "Simulated launch & live summary",
  },
] as const;

const ARCHITECTURE_LAYERS = [
  {
    layer: "UI & App Router",
    path: "src/app/",
    responsibility: "Light-mode Connected University workspace and API routes",
  },
  {
    layer: "Auth & Role Guard",
    path: "src/lib/auth/",
    responsibility:
      "Server-side MARKETING vs ADMISSIONS enforcement (403 on planner routes)",
  },
  {
    layer: "Workflow State Machine",
    path: "src/lib/workflow/",
    responsibility: "Explicit lifecycle states and valid transition guards",
  },
  {
    layer: "Validation & Errors",
    path: "src/lib/validation/, src/lib/errors.ts",
    responsibility: "Zod schemas, env validation, normalized HTTP error responses",
  },
  {
    layer: "Repositories & Prisma",
    path: "src/lib/repositories/, prisma/",
    responsibility: "PostgreSQL (Supabase) persistence with transactional writes",
  },
  {
    layer: "Generation Providers",
    path: "src/lib/providers/text-generator/",
    responsibility:
      "Single interface for offline template and optional env-key LLM providers",
  },
];

export default function HomePage() {
  return (
    <div className="min-h-screen bg-[#F6F7F8] text-[#111827]">
      <header className="border-b border-[#E2E5E9] bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-md bg-[#1B365D] text-xs font-semibold tracking-wider text-white">
              CU
            </div>
            <div>
              <p className="text-xs font-medium uppercase tracking-wider text-[#4B5563]">
                Connected University
              </p>
              <h1 className="text-base font-semibold text-[#111827]">
                EDMO 360 Campaign Planner
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <span className="inline-flex items-center rounded-md border border-[#E2E5E9] bg-[#F9FAFB] px-2.5 py-1 text-xs font-medium text-[#374151]">
              Phase 1: Foundation Ready
            </span>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-6 px-6 py-8">
        <section className="rounded-lg border border-[#E2E5E9] bg-white p-6">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-lg font-semibold text-[#111827]">
                Architecture &amp; Database Foundation
              </h2>
              <p className="mt-1 text-sm text-[#4B5563]">
                Core Next.js App Router, Prisma PostgreSQL schema, explicit
                workflow state machine, Zod validation, and role-based access
                boundaries are initialized.
              </p>
            </div>
            <a
              href="/api/health"
              className="inline-flex shrink-0 items-center justify-center rounded-md border border-[#1B365D] bg-[#1B365D] px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-[#142947]"
            >
              Inspect /api/health
            </a>
          </div>
        </section>

        <section className="grid gap-6 lg:grid-cols-2">
          <div className="rounded-lg border border-[#E2E5E9] bg-white p-6">
            <h3 className="text-sm font-semibold uppercase tracking-wider text-[#4B5563]">
              Workflow State Machine
            </h3>
            <ol className="mt-4 space-y-3">
              {WORKFLOW_STEPS.map((item) => (
                <li
                  key={item.key}
                  className="flex items-start gap-3 rounded-md border border-[#E2E5E9] bg-[#F9FAFB] px-3.5 py-2.5"
                >
                  <span className="font-mono text-xs font-semibold text-[#1B365D]">
                    {item.step}
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-[#111827]">
                      {WORKFLOW_STATE_LABELS[item.key]}
                    </p>
                    <p className="text-xs text-[#4B5563]">{item.detail}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>

          <div className="rounded-lg border border-[#E2E5E9] bg-white p-6">
            <h3 className="text-sm font-semibold uppercase tracking-wider text-[#4B5563]">
              Modular Codebase Layers
            </h3>
            <div className="mt-4 space-y-3">
              {ARCHITECTURE_LAYERS.map((item) => (
                <div
                  key={item.layer}
                  className="rounded-md border border-[#E2E5E9] bg-[#F9FAFB] px-3.5 py-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-medium text-[#111827]">
                      {item.layer}
                    </p>
                    <code className="font-mono text-xs text-[#1B365D]">
                      {item.path}
                    </code>
                  </div>
                  <p className="mt-0.5 text-xs text-[#4B5563]">
                    {item.responsibility}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
