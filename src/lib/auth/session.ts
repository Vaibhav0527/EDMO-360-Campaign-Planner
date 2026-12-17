import { UserRole } from "@prisma/client";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { UnauthorizedError } from "@/lib/errors";
import { findUserById } from "@/lib/repositories/user.repository";
import {
  assertMarketingRole,
  type AuthenticatedUser,
} from "@/lib/auth/roles";

export { assertMarketingRole, type AuthenticatedUser };

/**
 * Resolves the currently authenticated user from the signed Auth.js session
 * and verifies their authoritative role directly from PostgreSQL.
 * Never trusts client-provided headers or role claims.
 */
export async function getServerSessionUser(): Promise<AuthenticatedUser | null> {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) {
    return null;
  }

  const dbUser = await findUserById(userId);
  if (!dbUser) {
    return null;
  }

  return {
    id: dbUser.id,
    email: dbUser.email,
    name: dbUser.name,
    role: dbUser.role,
    title: dbUser.title,
  };
}

export async function requireAuthenticatedUser(): Promise<AuthenticatedUser> {
  const user = await getServerSessionUser();
  if (!user) {
    throw new UnauthorizedError("Authentication required");
  }
  return user;
}

/**
 * Server-side API guard: enforces authentication (401) and MARKETING role (403).
 */
export async function requireMarketingUser(): Promise<AuthenticatedUser> {
  const user = await requireAuthenticatedUser();
  assertMarketingRole(user);
  return user;
}

/**
 * Server Component page guard for any authenticated route (/profile, /access-denied).
 */
export async function requireAuthenticatedPageAccess(): Promise<AuthenticatedUser> {
  const user = await getServerSessionUser();
  if (!user) {
    redirect("/login");
  }
  return user;
}

/**
 * Server Component page guard for MARKETING-only workspace pages.
 */
export async function requireMarketingPageAccess(): Promise<AuthenticatedUser> {
  const user = await requireAuthenticatedPageAccess();
  if (user.role !== UserRole.MARKETING) {
    redirect("/access-denied");
  }
  return user;
}
