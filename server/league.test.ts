import { expect, test } from "bun:test";
import { Database } from "bun:sqlite";
import { rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { createLeagueServer, MAX_BODY, openDb, SCHEMA_VERSION, weekAt } from "./league.ts";

const MON = Date.parse("2026-09-28T10:00:00Z"), WEEK = 7 * 86_400_000;

function setup(groupSize = 10) {
  let clock = MON;
  const app = createLeagueServer(openDb(), { now: () => clock, groupSize });
  const call = async (method: string, path: string, body?: unknown, token?: string) => {
    const headers: Record<string, string> = {};
    if (token) headers.authorization = `Bearer ${token}`;
    const res = await app(new Request(`http://x${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) }));
    return { status: res.status, body: (await res.json()) as any };
  };
  const register = async (name: string) => (await call("POST", "/v1/players", { name })).body as { id: string; token: string };
  return { call, register, advance: (ms: number) => { clock += ms; } };
}

test("weeks are UTC Mondays", () => {
  expect(weekAt(Date.parse("2026-10-04T23:59:59Z"))).toBe("2026-09-28");
  expect(weekAt(Date.parse("2026-10-05T00:00:00Z"))).toBe("2026-10-05");
});

test("register validates the name and returns a token once", async () => {
  const { call } = setup();
  expect((await call("POST", "/v1/players", { name: "" })).status).toBe(400);
  expect((await call("POST", "/v1/players", { name: "x".repeat(25) })).status).toBe(400);
  expect((await call("POST", "/v1/players", "nope")).status).toBe(400);
  const r = await call("POST", "/v1/players", { name: "  Ana   Maria ", lang: "ro" });
  expect(r.status).toBe(201);
  expect(r.body).toMatchObject({ name: "Ana Maria", lang: "ro" });
  expect(r.body.token).toMatch(/^[0-9a-f]{64}$/);
});

test("me needs a valid token", async () => {
  const { call } = setup();
  expect((await call("GET", "/v1/me/league")).status).toBe(401);
  expect((await call("GET", "/v1/me/league", undefined, "0".repeat(64))).status).toBe(401);
});

test("players fill leagues of the group size, then a new league opens", async () => {
  const { call, register } = setup(3);
  for (const n of ["A", "B", "C", "D"]) await call("GET", "/v1/me/league", undefined, (await register(n)).token);
  const { body } = await call("GET", "/v1/leagues");
  expect(body.week).toBe("2026-09-28");
  expect(body.leagues.map((l: any) => l.members)).toEqual([3, 1]);
  expect(body.leagues.every((l: any) => l.tier === 0)).toBe(true);
});

test("xp is a weekly total that never goes down; standings rank by it", async () => {
  const { call, register } = setup();
  const a = await register("A"), b = await register("B");
  await call("PUT", "/v1/me/xp", { xp: 40 }, a.token);
  await call("PUT", "/v1/me/xp", { xp: 90 }, b.token);
  const r = await call("PUT", "/v1/me/xp", { xp: 10 }, a.token);
  expect(r.body.standings.map((s: any) => [s.name, s.xp])).toEqual([["B", 90], ["A", 40]]);
  expect(r.body.me).toMatchObject({ id: a.id, rank: 2, last: null });
  for (const xp of [-1, 1.5, "5", 1e9]) expect((await call("PUT", "/v1/me/xp", { xp }, a.token)).status).toBe(400);
});

test("next week: top 3 with XP go up, bottom 3 go down (not from Seed), the rest stay", async () => {
  const { call, register, advance } = setup();
  const ps = [];
  for (let i = 0; i < 10; i++) ps.push(await register(`P${i}`));
  // Week 1 in Seed: P0 has most XP, P9 least. Seed has no demotion.
  for (const [i, p] of ps.entries()) await call("PUT", "/v1/me/xp", { xp: (10 - i) * 10 }, p.token);
  advance(WEEK);
  const tiers = [];
  for (const p of ps) { const r = await call("GET", "/v1/me/league", undefined, p.token); tiers.push([r.body.tier, r.body.me.last]); }
  expect(tiers.slice(0, 3)).toEqual([[1, "up"], [1, "up"], [1, "up"]]);
  expect(tiers.slice(3).every(([t, l]) => t === 0 && l === "stay")).toBe(true);

  // Week 2 in tier 1: P2 has no XP, so it drops back.
  await call("PUT", "/v1/me/xp", { xp: 50 }, ps[0].token);
  await call("PUT", "/v1/me/xp", { xp: 20 }, ps[1].token);
  advance(WEEK);
  const r = await call("GET", "/v1/me/league", undefined, ps[2].token);
  expect([r.body.tier, r.body.me.last]).toEqual([0, "down"]);
  expect((await call("GET", "/v1/me/league", undefined, ps[0].token)).body.tier).toBe(2);
});

test("no XP means no promotion; after a break the last league still counts, once", async () => {
  const { call, register, advance } = setup(3);
  const [a, b, c] = [await register("A"), await register("B"), await register("C")];
  await call("GET", "/v1/me/league", undefined, a.token);
  await call("GET", "/v1/me/league", undefined, b.token);
  await call("GET", "/v1/me/league", undefined, c.token);
  advance(WEEK);
  expect((await call("GET", "/v1/me/league", undefined, a.token)).body.me.last).toBe("stay"); // no XP, no promotion
  // A wins a league of three (1 moves up), then skips two weeks: the win still promotes it when it returns, and only once.
  await call("PUT", "/v1/me/xp", { xp: 30 }, a.token);
  await call("GET", "/v1/me/league", undefined, b.token);
  await call("GET", "/v1/me/league", undefined, c.token);
  advance(3 * WEEK);
  let r = await call("GET", "/v1/me/league", undefined, a.token);
  expect([r.body.tier, r.body.me.last]).toEqual([1, "up"]);
  advance(WEEK);
  r = await call("GET", "/v1/me/league", undefined, a.token);
  expect([r.body.tier, r.body.me.last]).toEqual([1, "stay"]);
});

test("zones shrink with the league: a lone player or a pair never moves", async () => {
  const { call, register, advance } = setup();
  const a = await register("A");
  for (let w = 0; w < 4; w++) { await call("PUT", "/v1/me/xp", { xp: 500 }, a.token); advance(WEEK); }
  const r = await call("GET", "/v1/me/league", undefined, a.token);
  expect([r.body.tier, r.body.me.last, r.body.zones]).toEqual([0, "stay", { up: 0, down: 0 }]);
  const b = await register("B"), c = await register("C");
  await call("GET", "/v1/me/league", undefined, b.token);
  expect((await call("GET", "/v1/me/league", undefined, c.token)).body.zones).toEqual({ up: 1, down: 0 }); // Seed: none down
});

test("last week's XP is taken in the grace period, and results wait for it", async () => {
  let clock = Date.parse("2026-10-04T23:00:00Z"); // Sunday 23:00 UTC
  const app = createLeagueServer(openDb(), { now: () => clock, groupSize: 10 });
  const call = async (method: string, path: string, body?: unknown, token?: string) => {
    const res = await app(new Request(`http://x${path}`, { method, headers: token ? { authorization: `Bearer ${token}` } : {}, body: body === undefined ? undefined : JSON.stringify(body) }));
    return { status: res.status, body: (await res.json()) as any };
  };
  const ps = [];
  for (const n of ["A", "B", "C"]) ps.push((await call("POST", "/v1/players", { name: n })).body);
  await call("PUT", "/v1/me/xp", { xp: 10 }, ps[0].token);
  await call("PUT", "/v1/me/xp", { xp: 50 }, ps[1].token);
  await call("PUT", "/v1/me/xp", { xp: 40 }, ps[2].token);

  clock = Date.parse("2026-10-05T00:30:00Z"); // Monday, in the grace period
  // A was offline at midnight: last week's final 90 still counts.
  let r = await call("PUT", "/v1/me/xp", { week: "2026-09-28", xp: 90 }, ps[0].token);
  expect(r.status).toBe(200);
  expect(r.body).toMatchObject({ settling: true, week: "2026-09-28" });
  expect(r.body.standings[0]).toMatchObject({ name: "A", xp: 90 });
  // New XP this week is kept while the old week settles.
  r = await call("PUT", "/v1/me/xp", { xp: 15 }, ps[0].token);
  expect(r.body.settling).toBe(true);
  // Last week isn't settled for anyone yet; a player who wasn't in it is placed right away.
  const d = (await call("POST", "/v1/players", { name: "D" })).body;
  expect((await call("GET", "/v1/me/league", undefined, d.token)).body.settling).toBeUndefined();
  expect((await call("PUT", "/v1/me/xp", { week: "2026-09-28", xp: 5 }, d.token)).status).toBe(409); // wasn't in it
  expect((await call("PUT", "/v1/me/xp", { week: "2026-09-21", xp: 5 }, ps[0].token)).status).toBe(400);

  clock = Date.parse("2026-10-05T02:00:00Z"); // grace over
  expect((await call("PUT", "/v1/me/xp", { week: "2026-09-28", xp: 99 }, ps[1].token)).status).toBe(409);
  r = await call("GET", "/v1/me/league", undefined, ps[0].token);
  expect([r.body.week, r.body.tier, r.body.me.last]).toEqual(["2026-10-05", 1, "up"]); // A won with the late 90
  expect(r.body.standings.find((s: any) => s.name === "A").xp).toBe(15);
});

test("list filters and one league by id", async () => {
  const { call, register } = setup();
  const a = await register("A");
  const mine = (await call("GET", "/v1/me/league", undefined, a.token)).body;
  expect((await call("GET", `/v1/leagues/${mine.id}`)).body).toMatchObject({ id: mine.id, tier: 0, zones: { up: 0, down: 0 }, endsAt: "2026-10-05T00:00:00.000Z" });
  expect((await call("GET", "/v1/leagues/999")).status).toBe(404);
  expect((await call("GET", "/v1/leagues?tier=1")).body.leagues).toEqual([]);
  expect((await call("GET", "/v1/leagues?tier=10")).status).toBe(400);
  expect((await call("GET", "/v1/leagues?week=2026-09-29")).status).toBe(400);
  expect((await call("GET", "/v1/leagues?week=2026-09-21")).body.leagues).toEqual([]);
});

test("a body over the limit is refused before it is read", async () => {
  const { call } = setup();
  expect((await call("POST", "/v1/players", { name: "A", pad: "x".repeat(MAX_BODY) })).status).toBe(400);
});

test("migrations: a database from before user_version keeps its data and moves to the current schema", () => {
  const path = `${tmpdir()}/league-migrate-${process.pid}-${Date.now()}.db`;
  const old = new Database(path);
  old.exec(`
    CREATE TABLE players (id TEXT PRIMARY KEY, token_hash TEXT NOT NULL UNIQUE, name TEXT NOT NULL, lang TEXT NOT NULL, tier INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL);
    CREATE TABLE leagues (id INTEGER PRIMARY KEY, week TEXT NOT NULL, tier INTEGER NOT NULL);
    CREATE TABLE members (league_id INTEGER NOT NULL REFERENCES leagues (id), player_id TEXT NOT NULL REFERENCES players (id),
      week TEXT NOT NULL, xp INTEGER NOT NULL DEFAULT 0, last TEXT, joined_at INTEGER NOT NULL, PRIMARY KEY (league_id, player_id), UNIQUE (player_id, week));
    INSERT INTO players VALUES ('p1', 'h', 'Ana', 'en', 2, 0);
    INSERT INTO leagues VALUES (1, '2026-09-28', 2);
    INSERT INTO members VALUES (1, 'p1', '2026-09-28', 77, NULL, 0);`);
  old.close();
  const db = openDb(path);
  expect(db.query("PRAGMA user_version").get()).toEqual({ user_version: SCHEMA_VERSION });
  expect(db.query("SELECT player_id, week, league_id, xp FROM members").all()).toEqual([{ player_id: "p1", week: "2026-09-28", league_id: 1, xp: 77 }]);
  db.close();
  expect(openDb(path).query("PRAGMA user_version").get()).toEqual({ user_version: SCHEMA_VERSION }); // reopening is a no-op
  new Database(path).exec(`PRAGMA user_version = ${SCHEMA_VERSION + 1}`);
  expect(() => openDb(path)).toThrow(/newer server/);
  for (const f of [path, `${path}-wal`, `${path}-shm`]) rmSync(f, { force: true });
});
