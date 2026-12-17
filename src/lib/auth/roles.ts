import { UserRole } from "@prisma/client";
import { ForbiddenError } from "@/lib/errors";

export interface AuthenticatedUser {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  title: string;
}

/**
 * Pure role assertion helper (used by server guards and unit tests).
 */
export function assertMarketingRole(user: AuthenticatedUser): void {
  if (user.role !== UserRole.MARKETING) {
    throw new ForbiddenError(
      "Admissions advisors cannot access the campaign planner",
      { role: user.role, email: user.email },
    );
  }
}
