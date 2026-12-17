import bcrypt from "bcryptjs";
import { UserRole } from "@prisma/client";
import { describe, expect, it, vi } from "vitest";
import { getEnv, resetEnvCache } from "@/lib/env";

vi.mock("@/auth", () => ({
  auth: vi.fn(),
}));

vi.mock("@/lib/repositories/user.repository", () => ({
  findUserById: vi.fn(),
}));

import { auth } from "@/auth";
import { findUserById } from "@/lib/repositories/user.repository";
import { sanitizeCallbackUrl } from "@/lib/auth/redirects";
import { GET as getCampaigns } from "@/app/api/campaigns/route";
import { GET as getActivity } from "@/app/api/activity/route";
import { NextRequest } from "next/server";

describe("Phase 2 Authentication & Role Enforcement", () => {
  it("verifies securely hashed demo passwords with bcryptjs", async () => {
    const hash = await bcrypt.hash("Marketing@2026!", 10);
    expect(hash).not.toBe("Marketing@2026!");
    expect(await bcrypt.compare("Marketing@2026!", hash)).toBe(true);
    expect(await bcrypt.compare("WrongPassword", hash)).toBe(false);
  });

  it("requires AUTH_SECRET of at least 16 characters", () => {
    resetEnvCache();
    expect(() =>
      getEnv({
        DATABASE_URL: "postgresql://user:pass@localhost:6543/postgres",
        DIRECT_URL: "postgresql://user:pass@localhost:5432/postgres",
        AUTH_SECRET: "short",
        TEXT_GENERATOR_PROVIDER: "template",
        NODE_ENV: "test",
      }),
    ).toThrow(/AUTH_SECRET/);
  });

  it("returns 401 Unauthorized on /api/campaigns when unauthenticated", async () => {
    vi.mocked(auth).mockResolvedValueOnce(null as never);
    const res = await getCampaigns();
    expect(res.status).toBe(401);
    const body = await res.json();
    expect(body.error.code).toBe("UNAUTHORIZED");
  });

  it("returns 403 Forbidden on /api/campaigns and /api/activity for ADMISSIONS role", async () => {
    vi.mocked(auth).mockResolvedValue({
      user: { id: "u_adm", role: UserRole.MARKETING },
    } as never);
    // Authoritative DB lookup returns ADMISSIONS even if a token claim were stale
    vi.mocked(findUserById).mockResolvedValue({
      id: "u_adm",
      email: "alex.rivera@connected.example.edu",
      name: "Alex Rivera",
      passwordHash: "hashed",
      role: UserRole.ADMISSIONS,
      title: "Senior Admissions Advisor",
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    const campaignsRes = await getCampaigns();
    expect(campaignsRes.status).toBe(403);

    const activityRes = await getActivity(
      new NextRequest("http://localhost:3000/api/activity"),
    );
    expect(activityRes.status).toBe(403);
  });

  it("sanitizes callbackUrl to prevent open redirects", () => {
    expect(sanitizeCallbackUrl("/planner?briefId=abc")).toBe(
      "/planner?briefId=abc",
    );
    expect(sanitizeCallbackUrl("https://evil.example.com")).toBe("/");
    expect(sanitizeCallbackUrl("//evil.example.com")).toBe("/");
    expect(sanitizeCallbackUrl("/\\evil.example.com")).toBe("/");
    expect(sanitizeCallbackUrl(undefined)).toBe("/");
  });
});
