import { UserRole, WorkflowState } from "@prisma/client";
import { describe, expect, it } from "vitest";
import { assertMarketingRole, type AuthenticatedUser } from "@/lib/auth/roles";
import { getEnv, resetEnvCache } from "@/lib/env";
import {
  ForbiddenError,
  WorkflowTransitionError,
  handleApiError,
} from "@/lib/errors";
import {
  assertValidWorkflowTransition,
  canTransitionWorkflow,
} from "@/lib/workflow/state-machine";

describe("Phase 1 Foundation", () => {
  describe("Workflow state machine", () => {
    it("allows valid forward transitions", () => {
      expect(
        canTransitionWorkflow(
          WorkflowState.BRIEF_DRAFT,
          WorkflowState.RECOMMENDATIONS_READY,
        ),
      ).toBe(true);
      expect(
        canTransitionWorkflow(
          WorkflowState.RECOMMENDATIONS_READY,
          WorkflowState.PLAN_APPROVED,
        ),
      ).toBe(true);
      expect(
        canTransitionWorkflow(
          WorkflowState.READY_TO_LAUNCH,
          WorkflowState.LAUNCHED,
        ),
      ).toBe(true);
    });

    it("blocks skipping required approval gates", () => {
      expect(
        canTransitionWorkflow(
          WorkflowState.BRIEF_DRAFT,
          WorkflowState.LAUNCHED,
        ),
      ).toBe(false);
      expect(
        canTransitionWorkflow(
          WorkflowState.PLAN_APPROVED,
          WorkflowState.LAUNCHED,
        ),
      ).toBe(false);
      expect(() =>
        assertValidWorkflowTransition(
          WorkflowState.DRAFTS_IN_REVIEW,
          WorkflowState.LAUNCHED,
        ),
      ).toThrow(WorkflowTransitionError);
    });

    it("treats LAUNCHED as terminal", () => {
      expect(
        canTransitionWorkflow(
          WorkflowState.LAUNCHED,
          WorkflowState.DRAFTS_IN_REVIEW,
        ),
      ).toBe(false);
    });
  });

  describe("Role access guard", () => {
    const marketingUser: AuthenticatedUser = {
      id: "u_mkt",
      email: "maya.chen@connected.example.edu",
      name: "Maya Chen",
      role: UserRole.MARKETING,
      title: "Director of Enrollment Marketing",
    };

    const admissionsUser: AuthenticatedUser = {
      id: "u_adm",
      email: "alex.rivera@connected.example.edu",
      name: "Alex Rivera",
      role: UserRole.ADMISSIONS,
      title: "Senior Admissions Advisor",
    };

    it("allows MARKETING users", () => {
      expect(() => assertMarketingRole(marketingUser)).not.toThrow();
    });

    it("blocks ADMISSIONS users with ForbiddenError", () => {
      expect(() => assertMarketingRole(admissionsUser)).toThrow(ForbiddenError);
    });
  });

  describe("Environment validation", () => {
    it("accepts valid template configuration", () => {
      resetEnvCache();
      const env = getEnv({
        DATABASE_URL: "postgresql://user:pass@localhost:6543/postgres",
        DIRECT_URL: "postgresql://user:pass@localhost:5432/postgres",
        AUTH_SECRET: "test-auth-secret-at-least-16-chars",
        TEXT_GENERATOR_PROVIDER: "template",
        NODE_ENV: "test",
      });
      expect(env.TEXT_GENERATOR_PROVIDER).toBe("template");
    });

    it("rejects missing LLM keys when provider is llm", () => {
      resetEnvCache();
      expect(() =>
        getEnv({
          DATABASE_URL: "postgresql://user:pass@localhost:6543/postgres",
          DIRECT_URL: "postgresql://user:pass@localhost:5432/postgres",
          AUTH_SECRET: "test-auth-secret-at-least-16-chars",
          TEXT_GENERATOR_PROVIDER: "llm",
          NODE_ENV: "test",
        }),
      ).toThrow(/TEXT_GENERATOR_PROVIDER is 'llm'/);
    });
  });

  describe("API error normalization", () => {
    it("serializes AppError into structured JSON with status code", async () => {
      const response = handleApiError(new ForbiddenError());
      expect(response.status).toBe(403);
      const body = await response.json();
      expect(body.error.code).toBe("FORBIDDEN");
    });
  });
});
