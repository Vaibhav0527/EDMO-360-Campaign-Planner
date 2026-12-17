import { WorkflowState } from "@prisma/client";
import { WorkflowTransitionError } from "@/lib/errors";

/**
 * Explicit directed state graph for an EventBrief's lifecycle.
 *
 * Forward path:
 *   BRIEF_DRAFT -> RECOMMENDATIONS_READY -> PLAN_APPROVED -> DRAFTS_IN_REVIEW -> READY_TO_LAUNCH -> LAUNCHED
 *
 * Controlled re-evaluation transitions:
 *   - Editing a brief or regenerating recommendations from RECOMMENDATIONS_READY / PLAN_APPROVED / DRAFTS_IN_REVIEW / READY_TO_LAUNCH
 *     resets downstream approvals back to RECOMMENDATIONS_READY.
 *   - Editing or regenerating an asset while READY_TO_LAUNCH moves the brief back to DRAFTS_IN_REVIEW until re-approved.
 *   - LAUNCHED is terminal.
 */
export const VALID_WORKFLOW_TRANSITIONS: Record<WorkflowState, readonly WorkflowState[]> = {
  BRIEF_DRAFT: [WorkflowState.RECOMMENDATIONS_READY],
  RECOMMENDATIONS_READY: [
    WorkflowState.RECOMMENDATIONS_READY,
    WorkflowState.PLAN_APPROVED,
  ],
  PLAN_APPROVED: [
    WorkflowState.RECOMMENDATIONS_READY,
    WorkflowState.PLAN_APPROVED,
    WorkflowState.DRAFTS_IN_REVIEW,
  ],
  DRAFTS_IN_REVIEW: [
    WorkflowState.RECOMMENDATIONS_READY,
    WorkflowState.DRAFTS_IN_REVIEW,
    WorkflowState.READY_TO_LAUNCH,
  ],
  READY_TO_LAUNCH: [
    WorkflowState.RECOMMENDATIONS_READY,
    WorkflowState.DRAFTS_IN_REVIEW,
    WorkflowState.LAUNCHED,
  ],
  LAUNCHED: [],
};

export function canTransitionWorkflow(
  from: WorkflowState,
  to: WorkflowState,
): boolean {
  return VALID_WORKFLOW_TRANSITIONS[from].includes(to);
}

export function assertValidWorkflowTransition(
  from: WorkflowState,
  to: WorkflowState,
): void {
  if (!canTransitionWorkflow(from, to)) {
    throw new WorkflowTransitionError(from, to);
  }
}

export const WORKFLOW_STATE_LABELS: Record<WorkflowState, string> = {
  BRIEF_DRAFT: "Brief Draft",
  RECOMMENDATIONS_READY: "Recommendations Ready",
  PLAN_APPROVED: "Plan Approved",
  DRAFTS_IN_REVIEW: "Drafts in Review",
  READY_TO_LAUNCH: "Ready to Launch",
  LAUNCHED: "Launched",
};
