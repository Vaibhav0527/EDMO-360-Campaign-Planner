import { UserRole } from "@prisma/client";
import { ForbiddenError, UnauthorizedError } from "@/lib/errors";
import { findUserByEmail, findUserById } from "@/lib/repositories/user.repository";

export interface AuthenticatedUser {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  title: string;
}

export const ROLE_HEADER_USER_ID = "x-edmo-user-id";
export const ROLE_HEADER_USER_EMAIL = "x-edmo-user-email";
export const ROLE_COOKIE_USER_EMAIL = "edmo_user_email";

/**
 * Resolves the acting user from request headers or cookies.
 * Defaults to no user if neither is provided so API routes fail closed.
 */
export async function resolveRequestUser(
  headers: Headers,
  cookieEmail?: string,
): Promise<AuthenticatedUser> {
  const userId = headers.get(ROLE_HEADER_USER_ID)?.trim();
  if (userId) {
    const user = await findUserById(userId);
    if (!user) {
      throw new UnauthorizedError("Unknown user ID in request header");
    }
    return user;
  }

  const email =
    headers.get(ROLE_HEADER_USER_EMAIL)?.trim() ?? cookieEmail?.trim();
  if (email) {
    const user = await findUserByEmail(email);
    if (!user) {
      throw new UnauthorizedError("Unknown user email in session");
    }
    return user;
  }

  throw new UnauthorizedError(
    "Missing user identity. Provide x-edmo-user-email or sign in via role switcher.",
  );
}

/**
 * Enforces that the acting user has the MARKETING role.
 * Admissions advisors are blocked on the server with 403 Forbidden.
 */
export function assertMarketingRole(user: AuthenticatedUser): void {
  if (user.role !== UserRole.MARKETING) {
    throw new ForbiddenError(
      "Admissions advisors cannot access the campaign planner",
      { role: user.role, email: user.email },
    );
  }
}

export async function requireMarketingUser(
  headers: Headers,
  cookieEmail?: string,
): Promise<AuthenticatedUser> {
  const user = await resolveRequestUser(headers, cookieEmail);
  assertMarketingRole(user);
  return user;
}
