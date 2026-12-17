import { expect, test, type APIResponse } from "@playwright/test";

test("retired channel retains history, and stale plans block asset mutations", async ({ request }) => {
  test.setTimeout(480000);
  const csrf = await (await request.get("/api/auth/csrf")).json();
  await request.post("/api/auth/callback/credentials", {
    form: { csrfToken: csrf.csrfToken, email: "maya.chen@connected.example.edu", password: "Marketing@2026!" },
    headers: { "X-Auth-Return-Redirect": "1" },
  });
  async function read(response: APIResponse) {
    expect(response.status(), response.url()).toBeLessThan(300);
    return (await response.json()).brief;
  }
  const brief = await read(await request.post("/api/campaigns", { data: {
    title: "Channel history test " + Date.now(), eventType: "Webinar",
    program: "MBA", audience: "Working professionals", dateTime: "2027-04-01T17:00:00Z",
    timezone: "America/Chicago", paidBudget: 3000, registrationGoal: 80, generateRecommendations: true,
  }}));
  const url = "/api/campaigns/" + brief.id;
  const [first, second] = brief.recommendations;
  const selections = (includeFirst: boolean) => [first, second].map((rec, i) => ({
    recommendationId: rec.id, editedBudget: rec.editedBudget, isSelected: i === 1 || includeFirst,
  }));
  async function generate(includeFirst: boolean) {
    await read(await request.post(url + "/plan/approve", { data: { selections: selections(includeFirst) } }));
    return read(await request.post(url + "/assets/generate"));
  }
  type Asset = { id: string; channel: string; versions: { id: string }[]; status: string };
  const find = (assets: Asset[]) => assets.find(a => a.channel === first.channel);
  const original = find((await generate(true)).assets)!;
  const assetUrl = url + "/assets/" + original.id;
  await read(await request.post(assetUrl + "/approve"));
  const revised = await read(await request.patch(url + "/recommendations", {
    data: { recommendations: selections(false) },
  }));
  expect(revised.assets).toHaveLength(0);
  expect((await request.post(assetUrl + "/approve")).status()).toBe(409);
  expect((await request.post(assetUrl + "/regenerate")).status()).toBe(409);
  const reduced = await generate(false);
  expect(reduced.assets).toHaveLength(3);
  expect(find(reduced.assets)).toBeUndefined();
  await read(await request.post(url + "/assets/" + reduced.assets[0].id + "/approve"));
  const changed = await read(await request.patch(url, { data: { title: brief.title + " revised" } }));
  expect(changed.assets).toHaveLength(0);
  const restored = find((await generate(true)).assets)!;
  expect(restored.id).toBe(original.id);
  expect(restored.versions).toHaveLength(2);
  expect(restored.versions[1].id).toBe(original.versions[0].id);
  expect(restored.status).toBe("DRAFT");
});
