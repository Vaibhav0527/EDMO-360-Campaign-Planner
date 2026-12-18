import { describe, expect, it, vi } from "vitest";
import { parsePlainLanguageBrief } from "@/lib/services/chat-planner.service";
import { createBriefSchema } from "@/lib/validation/brief.schema";
import { auditFilters, listAuditLogs } from "@/lib/repositories/audit.repository";
import { prisma } from "@/lib/db/prisma";

vi.mock("@/lib/db/prisma", () => ({ prisma: { $queryRaw: vi.fn() } }));

describe("Campaign chat dates", () => {
  const now = new Date("2026-12-18T10:00:00Z");
  it("creates a schema-valid brief for the next Jan 14 at 6pm New York time", () => {
    const parsed = parsePlainLanguageBrief("Plan a webinar for the Online MBA on Jan 14 with $4,000", now);
    const brief = createBriefSchema.parse(parsed);
    expect(brief.dateTime.toISOString()).toBe("2027-01-14T23:00:00.000Z");
    expect(brief.paidBudget).toBe(4000);
  });
  it("respects explicit years, summer time, and free events", () => {
    const brief = parsePlainLanguageBrief("Plan a workshop on June 5, 2028 with $0", now);
    expect(brief.dateTime).toBe("2028-06-05T22:00:00.000Z");
    expect(brief.paidBudget).toBe(0);
  });
  it("rejects invalid dates", () => {
    expect(() => parsePlainLanguageBrief("Plan a webinar on Feb 30", now)).toThrow(/valid event date/);
  });
});

describe("Activity history", () => {
  it("rejects invalid page offsets", () => {
    expect(auditFilters(new URLSearchParams("page=-2")).page).toBe(1);
  });
  it("filters before paging and loads beyond the previous 100 events", async () => {
    const query = vi.mocked(prisma.$queryRaw);
    query.mockResolvedValueOnce(Array.from({ length: 26 }, (_, i) => ({ id: String(i) })));
    const result = await listAuditLogs(new URLSearchParams("page=5&role=MARKETING&action=ASSET_EDITED&q=mba"));
    expect(result.logs).toHaveLength(25);
    expect(result.hasNext).toBe(true);
    const [, sql, limit, offset] = query.mock.calls[0];
    expect(sql).toMatchObject({ values: ["MARKETING", "ASSET_EDITED", "mba"] });
    expect([limit, offset]).toEqual([26, 100]);
    query.mockResolvedValueOnce([]);
    expect((await listAuditLogs(new URLSearchParams("page=6"))).hasNext).toBe(false);
  });
});
