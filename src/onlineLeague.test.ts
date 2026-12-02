import { test } from "node:test";
import assert from "node:assert/strict";
import { COLORS } from "./league.ts";
import { colorOf, leagueApi, LeagueHttpError, MAX_WEEK_XP, normalizeUrl, reports, serverWeek, weekXp } from "./onlineLeague.ts";

test("the server week is the UTC Monday", () => {
  assert.equal(serverWeek(Date.parse("2026-10-04T23:59:59Z")), "2026-09-28");
  assert.equal(serverWeek(Date.parse("2026-10-05T00:00:00Z")), "2026-10-05");
});

test("week XP sums the seven days from Monday", () => {
  const days = { "2026-09-27": 100, "2026-09-28": 10, "2026-10-01": 20, "2026-10-04": 5, "2026-10-05": 999 };
  assert.equal(weekXp(days, "2026-09-28"), 35);
  assert.equal(weekXp({}, "2026-09-28"), 0);
});

test("server URLs: https by default, no trailing slash, http(s) only", () => {
  assert.equal(normalizeUrl(" league.example.com/ "), "https://league.example.com");
  assert.equal(normalizeUrl("http://10.0.0.5:8787"), "http://10.0.0.5:8787");
  assert.equal(normalizeUrl("https://example.com/league/"), "https://example.com/league");
  assert.equal(normalizeUrl("ftp://example.com"), null);
  assert.equal(normalizeUrl("not a url"), null);
});

test("avatar colours are stable and from the palette", () => {
  assert.equal(colorOf("a13c8e67e34de933"), colorOf("a13c8e67e34de933"));
  assert.ok(COLORS.includes(colorOf("x")));
});

test("api: register and report send what the server expects", async () => {
  const calls: { url: string; init: RequestInit }[] = [];
  const http = (async (url: string, init: RequestInit) => {
    calls.push({ url, init });
    return new Response(JSON.stringify(url.endsWith("/players") ? { id: "p1", token: "t".repeat(64) } : { id: 1 }), { status: 200 });
  }) as typeof fetch;
  const api = leagueApi(http);
  const acc = await api.register("https://l.test", "x".repeat(30), "id");
  assert.deepEqual(acc, { url: "https://l.test", id: "p1", token: "t".repeat(64) });
  assert.deepEqual(JSON.parse(String(calls[0].init.body)), { name: "x".repeat(24), lang: "id" });
  await api.report(acc, MAX_WEEK_XP + 1);
  assert.equal(calls[1].url, "https://l.test/v1/me/xp");
  assert.equal(calls[1].init.method, "PUT");
  assert.equal((calls[1].init.headers as Record<string, string>).authorization, `Bearer ${"t".repeat(64)}`);
  assert.deepEqual(JSON.parse(String(calls[1].init.body)), { xp: MAX_WEEK_XP });
});

test("api: HTTP errors carry the status", async () => {
  const api = leagueApi((async () => new Response("{}", { status: 401 })) as unknown as typeof fetch);
  await assert.rejects(api.report({ url: "https://l.test", id: "p", token: "t" }, 1), (e) => e instanceof LeagueHttpError && e.status === 401);
});

test("reports: this week, plus last week's final XP during the grace period", () => {
  const days = { "2026-10-04": 30, "2026-10-05": 5 };
  assert.deepEqual(reports(days, Date.parse("2026-10-05T01:59:00Z")), [{ week: "2026-09-28", xp: 30 }, { week: "2026-10-05", xp: 5 }]);
  assert.deepEqual(reports(days, Date.parse("2026-10-05T02:00:00Z")), [{ week: "2026-10-05", xp: 5 }]);
  assert.deepEqual(reports(days, Date.parse("2026-10-04T12:00:00Z")), [{ week: "2026-09-28", xp: 30 }]);
});

test("api: last week's report names its week", async () => {
  let sent: unknown;
  const api = leagueApi((async (_: string, init: RequestInit) => { sent = JSON.parse(String(init.body)); return new Response("{}"); }) as unknown as typeof fetch);
  await api.report({ url: "https://l.test", id: "p", token: "t" }, 30, "2026-09-28");
  assert.deepEqual(sent, { xp: 30, week: "2026-09-28" });
});
