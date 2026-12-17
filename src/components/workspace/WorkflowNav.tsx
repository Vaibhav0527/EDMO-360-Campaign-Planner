"use client";

import { Check, ChevronRight } from "lucide-react";

export type PlannerStage = "brief" | "plan" | "assets" | "review" | "launch";

export const PLANNER_STAGES: Array<{
  id: PlannerStage;
  label: string;
  step: number;
}> = [
  { id: "brief", label: "Brief", step: 1 },
  { id: "plan", label: "Plan", step: 2 },
  { id: "assets", label: "Assets", step: 3 },
  { id: "review", label: "Review", step: 4 },
  { id: "launch", label: "Launch", step: 5 },
];

interface WorkflowNavProps {
  activeStage: PlannerStage;
  onSelectStage: (stage: PlannerStage) => void;
  completedStages?: PlannerStage[];
}

export function WorkflowNav({
  activeStage,
  onSelectStage,
  completedStages = [],
}: WorkflowNavProps) {
  return (
    <nav
      aria-label="Campaign workflow stages"
      className="flex flex-wrap items-center gap-1.5 rounded-lg border border-[#E0E5E2] bg-white p-2"
    >
      {PLANNER_STAGES.map((stage, index) => {
        const isCurrent = stage.id === activeStage;
        const isDone = completedStages.includes(stage.id);

        return (
          <div key={stage.id} className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => onSelectStage(stage.id)}
              aria-current={isCurrent ? "step" : undefined}
              className={`inline-flex items-center gap-2 rounded-md px-3 py-1.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#176B50] ${
                isCurrent
                  ? "bg-[#176B50] text-white"
                  : isDone
                    ? "bg-[#E6F2ED] text-[#176B50] hover:bg-[#D7EBE3]"
                    : "text-[#68736E] hover:bg-[#F7F8FA] hover:text-[#17221E]"
              }`}
            >
              <span
                className={`flex h-4 w-4 items-center justify-center rounded font-mono text-[10px] font-semibold ${
                  isCurrent
                    ? "bg-white/20 text-white"
                    : isDone
                      ? "bg-[#176B50] text-white"
                      : "bg-[#F7F8FA] text-[#68736E]"
                }`}
              >
                {isDone && !isCurrent ? (
                  <Check className="h-3 w-3" />
                ) : (
                  stage.step
                )}
              </span>
              <span>{stage.label}</span>
            </button>
            {index < PLANNER_STAGES.length - 1 ? (
              <ChevronRight className="h-3.5 w-3.5 text-[#C1C9C4]" />
            ) : null}
          </div>
        );
      })}
    </nav>
  );
}
