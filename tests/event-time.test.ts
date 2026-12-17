import { expect, it } from "vitest";
import { eventInstant, eventLocalTime } from "@/lib/event-time";
import { updateBriefSchema } from "@/lib/validation/brief.schema";

it.each([
  ["America/New_York", "2027-02-15T18:00", "2027-02-15T23:00:00.000Z"],
  ["America/New_York", "2027-07-15T18:00", "2027-07-15T22:00:00.000Z"],
  ["America/Chicago", "2027-02-15T18:00", "2027-02-16T00:00:00.000Z"],
  ["America/Phoenix", "2027-07-15T00:00", "2027-07-15T07:00:00.000Z"],
  ["UTC", "2027-03-14T02:30", "2027-03-14T02:30:00.000Z"],
])("round-trips %s %s", (zone, local, utc) => {
  expect(eventInstant(local, zone)).toBe(utc);
  expect(eventLocalTime(utc, zone)).toBe(local);
});

it("rejects skipped and ambiguous local times", () => {
  expect(() => eventInstant("2027-03-14T02:30", "America/New_York")).toThrow(/does not exist/);
  expect(() => eventInstant("2027-11-07T01:30", "America/New_York")).toThrow(/twice/);
});

it("requires explicit instants and preserves omitted zones on PATCH", () => {
  expect(updateBriefSchema.safeParse({ dateTime: "2027-02-15T18:00" }).success).toBe(false);
  expect(updateBriefSchema.safeParse({ timezone: "Invalid" }).success).toBe(false);
  expect(updateBriefSchema.parse({ title: "Webinar" })).toEqual({ title: "Webinar" });
});
