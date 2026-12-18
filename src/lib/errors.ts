import { NextResponse } from "next/server";
import { ZodError } from "zod";

export class AppError extends Error {
  public readonly statusCode: number;
  public readonly code: string;
  public readonly details?: unknown;

  constructor(
    message: string,
    statusCode = 500,
    code = "INTERNAL_ERROR",
    details?: unknown,
  ) {
    super(message);
    this.name = this.constructor.name;
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }
}

export class UnauthorizedError extends AppError {
  constructor(message = "Authentication required", details?: unknown) {
    super(message, 401, "UNAUTHORIZED", details);
  }
}

export class ForbiddenError extends AppError {
  constructor(
    message = "Admissions advisors cannot access the campaign planner",
    details?: unknown,
  ) {
    super(message, 403, "FORBIDDEN", details);
  }
}

export class ValidationError extends AppError {
  constructor(message = "Validation failed", details?: unknown) {
    super(message, 400, "VALIDATION_ERROR", details);
  }
}

export class NotFoundError extends AppError {
  constructor(message = "Resource not found", details?: unknown) {
    super(message, 404, "NOT_FOUND", details);
  }
}

export class ConflictError extends AppError {
  constructor(message = "Resource state conflict", details?: unknown) {
    super(message, 409, "CONFLICT", details);
  }
}

export class WorkflowTransitionError extends AppError {
  constructor(fromState: string, toState: string) {
    super(
      `Invalid workflow transition from ${fromState} to ${toState}`,
      409,
      "INVALID_WORKFLOW_TRANSITION",
      { fromState, toState },
    );
  }
}

export class ComplianceBlockedError extends AppError {
  constructor(violations: unknown[]) {
    super(
      "Asset approval blocked by compliance checks",
      422,
      "COMPLIANCE_BLOCKED",
      { violations },
    );
  }
}

export class RateLimitError extends AppError {
  constructor(retryAfterSeconds: number) {
    super(
      `Too many AI requests. Please retry in ${retryAfterSeconds} seconds.`,
      429,
      "RATE_LIMITED",
      { retryAfterSeconds },
    );
  }
}

/**
 * Normalizes known application and Zod errors into consistent JSON responses.
 */
export function handleApiError(error: unknown): NextResponse {
  if (error instanceof AppError) {
    return NextResponse.json(
      {
        error: {
          code: error.code,
          message: error.message,
          details: error.details ?? null,
        },
      },
      { status: error.statusCode },
    );
  }

  if (error instanceof ZodError) {
    return NextResponse.json(
      {
        error: {
          code: "VALIDATION_ERROR",
          message: "Request validation failed",
          details: error.issues.map((issue) => ({
            path: issue.path.join("."),
            message: issue.message,
          })),
        },
      },
      { status: 400 },
    );
  }

  if (error instanceof SyntaxError) {
    return NextResponse.json(
      {
        error: {
          code: "INVALID_JSON",
          message: "Malformed JSON request body",
          details: null,
        },
      },
      { status: 400 },
    );
  }

  console.error("[API_ERROR]", error);
  return NextResponse.json(
    {
      error: {
        code: "INTERNAL_ERROR",
        message: "An unexpected server error occurred",
        details: null,
      },
    },
    { status: 500 },
  );
}
