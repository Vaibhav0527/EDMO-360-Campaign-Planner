import { afterEach, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { encode } from "next-auth/jwt";
import { z } from "zod";
import { proxy } from "@/proxy";
import { parsePlainLanguageBrief } from "@/lib/services/chat-planner.service";
import { GeminiGenerationProvider, withChatDeadline } from "@/lib/providers/text-generator/gemini-provider";
import { withEditOrigins, versionLabel } from "@/lib/asset-origin";
import { isDemoTestBrief } from "@/lib/demo-briefs";
import type { AssetVersion, CampaignAsset } from "@prisma/client";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.useRealTimers();
});

it.each(["http", "https"])("never renews cookies on %s prefetch or anonymous requests", async protocol => {
  const secret = "unit-test-only-secret-for-auth-session";
  vi.stubEnv("AUTH_SECRET", secret);
  const salt = (protocol === "https" ? "__Secure-" : "") + "authjs.session-token";
  const token = await encode({ token: { id: "demo", role: "MARKETING" }, secret, salt });
  const url = protocol + "://localhost:3100/planner";
  const response = await proxy(new NextRequest(url, {
    headers: { cookie: salt + "=" + token, "next-router-prefetch": "1" },
  }));
  expect(response.status).toBe(200);
  expect(response.headers.has("set-cookie")).toBe(false);
  const loggedOut = await proxy(new NextRequest(url));
  expect(loggedOut.headers.get("location")).toContain("/login?");
  expect(loggedOut.headers.has("set-cookie")).toBe(false);
});

it("keeps the exact analytics brief fields during fallback", () => {
  const brief = parsePlainLanguageBrief("Plan a webinar for the MS Analytics on April 14, 2027 with $2,500. Title: QA Analytics Lab. Audience: retail analysts learning forecasting. Goal: 80 registrations. Time: 6 PM New York.");
  expect(brief).toMatchObject({
    title: "QA Analytics Lab", audience: "retail analysts learning forecasting",
    program: "MS Analytics", registrationGoal: 80, paidBudget: 2500,
    dateTime: "2027-04-14T22:00:00.000Z",
  });
});

it("keeps conversational title, target and clock fields", () => {
  const brief = parsePlainLanguageBrief("Plan a webinar for the MS Robotics on March 18, 2027 with $1,850. Title it QA Robotics Lab Tour. Target manufacturing engineers interested in cobots. Goal 60 registrations at 3:30 PM Chicago time.");
  expect(brief).toMatchObject({
    title: "QA Robotics Lab Tour", audience: "manufacturing engineers interested in cobots",
    registrationGoal: 60, dateTime: "2027-03-18T20:30:00.000Z",
  });
});

it("marks only the edited version and hides audit details", () => {
  const v1 = { versionNumber: 1, generatorProvider: "LLM" } as AssetVersion;
  const v2 = { ...v1, versionNumber: 2 };
  const brief = withEditOrigins({
    assets: ["a", "b"].map(id => ({ ...({ id } as CampaignAsset), currentVersion: v2, versions: [v1, v2] })),
    auditLogs: [{ entityId: "a", details: { versionNumber: 2 } }],
  });
  expect(brief).not.toHaveProperty("auditLogs");
  expect(brief.assets[0].versions.map(versionLabel)).toEqual(["Gemini AI", "Manual edit"]);
  expect(versionLabel(brief.assets[0].currentVersion)).toBe("Manual edit");
  expect(versionLabel(brief.assets[1].currentVersion)).toBe("Gemini AI");
});

it("limits dashboard exclusions to recognized test titles", () => {
  expect(isDemoTestBrief("QA Analytics Lab")).toBe(true);
  expect(isDemoTestBrief("Final Audit MBA Webinar 1797597597804")).toBe(true);
  expect(isDemoTestBrief("QA Engineering Webinar")).toBe(false);
  expect(isDemoTestBrief("MS Data Science Virtual Open House")).toBe(false);
});

it("retries invalid chat output once and joins visible parts only", async () => {
  const fetchFn = vi.fn().mockResolvedValueOnce(Response.json({ candidates: [{ content: { parts: [{ text: "{}" }] } }] }))
    .mockResolvedValueOnce(Response.json({ candidates: [{ content: { parts: [
      { thought: true, text: "ignored" }, { text: '{"ok":' }, { text: "true}" },
    ] } }] }));
  const provider = new GeminiGenerationProvider({ apiKey: "test", fetchFn });
  await expect(provider.requestStructuredJson("test", z.object({ ok: z.boolean() }), { retryInvalidOutput: true })).resolves.toEqual({ ok: true });
  expect(fetchFn).toHaveBeenCalledTimes(2);
});

it("shares one time budget across chat and recommendations", async () => {
  vi.useFakeTimers();
  const fetchFn = vi.fn();
  await withChatDeadline(async () => {
    vi.advanceTimersByTime(53000);
    const provider = new GeminiGenerationProvider({ apiKey: "test", fetchFn });
    await expect(provider.requestStructuredJson("test", z.string())).rejects.toMatchObject({ code: "PROVIDER_TIMEOUT" });
  });
  expect(fetchFn).not.toHaveBeenCalled();
});
