// Weekly leagues with real players. Bun + bun:sqlite; the rules (weeks, tiers, promotion zones) come from src/league.ts.
import { Database } from "bun:sqlite";
import { TIERS, weekOf, zones } from "../src/league.ts";

export const GROUP_SIZE = 10; // same as the app's league screen: 9 others and you
export const MAX_WEEK_XP = 50_000; // a sanity cap on what a client may report
/** After a week ends, its XP may still arrive for this long (a phone offline at midnight, a debounced report); its results wait until then. */
export const GRACE_MS = 2 * 3_600_000;
export const MAX_BODY = 4096;

type Player = { id: string; name: string; lang: string; tier: number };
type Result = "up" | "down" | "stay";

const DAY_MS = 86_400_000;
/** Monday (UTC) of the week containing `now`: every player shares one calendar, whatever their time zone. */
export const weekAt = (now: number) => weekOf(new Date(now).toISOString().slice(0, 10));
const weekStart = (week: string) => Date.parse(`${week}T00:00:00Z`);
/** Next Monday 00:00 UTC. */
const weekEnd = (week: string) => weekStart(week) + 7 * DAY_MS;
const prevWeek = (week: string) => new Date(weekStart(week) - 7 * DAY_MS).toISOString().slice(0, 10);

/** Who moves in a league of `n` players: the app's zones, but at most a third of the league each way.
 *  A full league (10) moves 3 up and 3 down; a lone player or a pair moves nowhere, so an empty league is no shortcut. */
export function leagueZones(tier: number, n: number) {
  const z = zones(tier), cap = Math.floor(n / 3);
  return { up: Math.min(z.up, cap), down: Math.min(z.down, cap) };
}

const hash = (token: string) => new Bun.CryptoHasher("sha256").update(token).digest("hex");
const randomHex = (bytes: number) => Buffer.from(crypto.getRandomValues(new Uint8Array(bytes))).toString("hex");

/** Schema versions, in order; `PRAGMA user_version` is how many have run. Append, never edit one that has shipped. */
const MIGRATIONS = [
  // 1: the first schema. IF NOT EXISTS: databases from before user_version already have it.
  `CREATE TABLE IF NOT EXISTS players (
     id TEXT PRIMARY KEY, token_hash TEXT NOT NULL UNIQUE, name TEXT NOT NULL,
     lang TEXT NOT NULL, tier INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL);
   CREATE TABLE IF NOT EXISTS leagues (id INTEGER PRIMARY KEY, week TEXT NOT NULL, tier INTEGER NOT NULL);
   CREATE INDEX IF NOT EXISTS leagues_week_tier ON leagues (week, tier);
   CREATE TABLE IF NOT EXISTS members (
     league_id INTEGER NOT NULL REFERENCES leagues (id), player_id TEXT NOT NULL REFERENCES players (id),
     week TEXT NOT NULL, xp INTEGER NOT NULL DEFAULT 0, last TEXT, joined_at INTEGER NOT NULL,
     PRIMARY KEY (league_id, player_id), UNIQUE (player_id, week));`,
  // 2: a player's week can exist before its league (XP that arrives while last week is still settling).
  `CREATE TABLE members_new (
     player_id TEXT NOT NULL REFERENCES players (id), week TEXT NOT NULL,
     league_id INTEGER REFERENCES leagues (id), xp INTEGER NOT NULL DEFAULT 0,
     last TEXT CHECK (last IN ('up', 'down', 'stay')), joined_at INTEGER NOT NULL,
     PRIMARY KEY (player_id, week));
   INSERT INTO members_new (player_id, week, league_id, xp, last, joined_at) SELECT player_id, week, league_id, xp, last, joined_at FROM members;
   DROP TABLE members;
   ALTER TABLE members_new RENAME TO members;
   CREATE INDEX members_league ON members (league_id);`,
];
export const SCHEMA_VERSION = MIGRATIONS.length;

export function openDb(path = ":memory:") {
  const db = new Database(path, { create: true, strict: true });
  db.exec("PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;");
  const version = db.query<{ user_version: number }, []>("PRAGMA user_version").get()!.user_version;
  if (version > MIGRATIONS.length) throw new Error(`league.db is schema ${version}, this server knows ${MIGRATIONS.length}: run a newer server`);
  for (let v = version; v < MIGRATIONS.length; v++) {
    db.transaction(() => { db.exec(MIGRATIONS[v]); db.exec(`PRAGMA user_version = ${v + 1}`); })();
  }
  return db;
}

export function createLeagueServer(db: Database, opts: { now?: () => number; groupSize?: number; origin?: string } = {}) {
  const now = opts.now ?? Date.now, size = opts.groupSize ?? GROUP_SIZE, origin = opts.origin ?? "*";

  const q = {
    insertPlayer: db.query("INSERT INTO players (id, token_hash, name, lang, created_at) VALUES ($id, $hash, $name, $lang, $at)"),
    playerByToken: db.query<Player, { hash: string }>("SELECT id, name, lang, tier FROM players WHERE token_hash = $hash"),
    setTier: db.query("UPDATE players SET tier = $tier WHERE id = $id"),
    membership: db.query<{ league_id: number | null; xp: number; last: Result | null }, { id: string; week: string }>(
      "SELECT league_id, xp, last FROM members WHERE player_id = $id AND week = $week"),
    // The most recent league before `week`, however long ago: a result is applied once, when the player next shows up.
    lastBefore: db.query<{ league_id: number; week: string }, { id: string; week: string }>(
      "SELECT league_id, week FROM members WHERE player_id = $id AND week < $week AND league_id IS NOT NULL ORDER BY week DESC LIMIT 1"),
    openLeague: db.query<{ id: number }, { week: string; tier: number; size: number }>(`
      SELECT l.id FROM leagues l LEFT JOIN members m ON m.league_id = l.id
      WHERE l.week = $week AND l.tier = $tier GROUP BY l.id HAVING COUNT(m.player_id) < $size ORDER BY l.id LIMIT 1`),
    insertLeague: db.query<{ id: number }, { week: string; tier: number }>("INSERT INTO leagues (week, tier) VALUES ($week, $tier) RETURNING id"),
    // A pending week (no league yet) is a row too, so its XP is kept; placing it fills in the league.
    upsertMember: db.query(`INSERT INTO members (player_id, week, league_id, last, joined_at) VALUES ($id, $week, $league, $last, $at)
      ON CONFLICT (player_id, week) DO UPDATE SET league_id = excluded.league_id, last = excluded.last, joined_at = excluded.joined_at`),
    setXp: db.query("UPDATE members SET xp = MAX(xp, $xp) WHERE player_id = $id AND week = $week"),
    league: db.query<{ id: number; week: string; tier: number }, { id: number }>("SELECT id, week, tier FROM leagues WHERE id = $id"),
    // Ties go to whoever joined first.
    standings: db.query<{ id: string; name: string; xp: number }, { id: number }>(`
      SELECT p.id, p.name, m.xp FROM members m JOIN players p ON p.id = m.player_id
      WHERE m.league_id = $id ORDER BY m.xp DESC, m.joined_at, p.id`),
    list: db.query<{ id: number; tier: number; members: number }, { week: string; tier: number | null }>(`
      SELECT l.id, l.tier, COUNT(m.player_id) AS members FROM leagues l LEFT JOIN members m ON m.league_id = l.id
      WHERE l.week = $week AND ($tier IS NULL OR l.tier = $tier) GROUP BY l.id ORDER BY l.tier DESC, l.id`),
  };

  /** How a finished league ended for one player: top `up` with some XP go up, bottom `down` go down (see leagueZones). */
  function settle(leagueId: number, playerId: string): Result {
    const l = q.league.get({ id: leagueId })!;
    const rows = q.standings.all({ id: leagueId });
    const i = rows.findIndex((r) => r.id === playerId), { up, down } = leagueZones(l.tier, rows.length);
    if (i < up && rows[i].xp > 0) return "up";
    if (i >= rows.length - down) return "down";
    return "stay";
  }

  /** The player's place this week. On first sight it settles their last league and joins one at the new tier;
   *  while last week is still in its grace period that has to wait: the week is kept as pending, `settling` names last week's league. */
  const place = db.transaction((p: Player, week: string): { league: number } | { settling: number } => {
    const have = q.membership.get({ id: p.id, week });
    if (have?.league_id) return { league: have.league_id };
    const prev = q.lastBefore.get({ id: p.id, week });
    if (prev && prev.week === prevWeek(week) && now() < weekStart(week) + GRACE_MS) {
      if (!have) q.upsertMember.run({ id: p.id, week, league: null, last: null, at: now() });
      return { settling: prev.league_id };
    }
    let last: Result | null = null;
    if (prev) {
      last = settle(prev.league_id, p.id);
      const tier = Math.min(TIERS - 1, Math.max(0, p.tier + (last === "up" ? 1 : last === "down" ? -1 : 0)));
      if (tier !== p.tier) q.setTier.run({ id: p.id, tier });
      p = { ...p, tier };
    }
    const league = q.openLeague.get({ week, tier: p.tier, size })?.id ?? q.insertLeague.get({ week, tier: p.tier })!.id;
    q.upsertMember.run({ id: p.id, week, league, last, at: now() });
    return { league };
  });

  function view(leagueId: number, me?: string) {
    const l = q.league.get({ id: leagueId });
    if (!l) return null;
    const rows = q.standings.all({ id: leagueId });
    const out: Record<string, unknown> = {
      id: l.id, week: l.week, tier: l.tier, endsAt: new Date(weekEnd(l.week)).toISOString(), zones: leagueZones(l.tier, rows.length),
      standings: rows.map((r, i) => ({ rank: i + 1, id: r.id, name: r.name, xp: r.xp })),
    };
    if (me) {
      out.me = { id: me, rank: rows.findIndex((r) => r.id === me) + 1, last: q.membership.get({ id: me, week: l.week })?.last ?? null };
    }
    return out;
  }
  /** This week's league, or last week's final standings with `settling: true` while its results wait for the grace period. */
  const placeView = (p: Player, week: string) => {
    const at = place(p, week);
    return "league" in at ? view(at.league, p.id) : { ...view(at.settling, p.id), settling: true };
  };

  const headers = { "content-type": "application/json", "access-control-allow-origin": origin };
  const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers });
  const fail = (status: number, error: string) => json({ error }, status);

  async function body(req: Request): Promise<Record<string, unknown> | null> {
    if (Number(req.headers.get("content-length") ?? 0) > MAX_BODY) return null; // refuse before reading it
    const text = await req.text();
    if (text.length > MAX_BODY) return null;
    try { const v = JSON.parse(text); return v && typeof v === "object" && !Array.isArray(v) ? v : null; } catch { return null; }
  }
  function auth(req: Request) {
    const m = /^Bearer ([0-9a-f]{64})$/.exec(req.headers.get("authorization") ?? "");
    return m ? q.playerByToken.get({ hash: hash(m[1]) }) : null;
  }

  return async function fetch(req: Request): Promise<Response> {
    const url = new URL(req.url), path = url.pathname, method = req.method;
    if (method === "OPTIONS") return new Response(null, { status: 204, headers: {
      "access-control-allow-origin": origin, "access-control-allow-methods": "GET, POST, PUT, OPTIONS",
      "access-control-allow-headers": "authorization, content-type", "access-control-max-age": "86400" } });

    if (method === "GET" && path === "/health") return json({ ok: true });

    // Register: an anonymous player. The token is shown once; keep it on the device.
    if (method === "POST" && path === "/v1/players") {
      const b = await body(req);
      const name = typeof b?.name === "string" ? b.name.trim().replace(/\s+/g, " ") : "";
      if (!name || [...name].length > 24 || /[\p{Cc}\p{Cf}]/u.test(name)) return fail(400, "name: 1–24 characters");
      const lang = typeof b?.lang === "string" && /^[a-z]{2,3}$/.test(b.lang) ? b.lang : "en";
      const id = randomHex(8), token = randomHex(32);
      q.insertPlayer.run({ id, hash: hash(token), name, lang, at: now() });
      return json({ id, token, name, lang }, 201);
    }

    // All leagues of a week (default: this one), optionally one tier.
    if (method === "GET" && path === "/v1/leagues") {
      const week = url.searchParams.get("week") ?? weekAt(now());
      if (!/^\d{4}-\d{2}-\d{2}$/.test(week) || weekOf(week) !== week) return fail(400, "week: a Monday, YYYY-MM-DD");
      const t = url.searchParams.get("tier");
      const tier = t === null ? null : Number(t);
      if (tier !== null && !(Number.isInteger(tier) && tier >= 0 && tier < TIERS)) return fail(400, `tier: 0–${TIERS - 1}`);
      return json({ week, leagues: q.list.all({ week, tier }) });
    }

    const one = /^\/v1\/leagues\/(\d+)$/.exec(path);
    if (method === "GET" && one) { const v = view(Number(one[1])); return v ? json(v) : fail(404, "not found"); }

    if (path === "/v1/me/league" || path === "/v1/me/xp") {
      const p = auth(req);
      if (!p) return fail(401, "unauthorized");
      const week = weekAt(now());
      if (method === "GET" && path === "/v1/me/league") return json(placeView(p, week));
      // A week's XP so far, as a total (not a delta), so a retried request is harmless. It never goes down.
      // `week` defaults to this one; last week's is still taken during its grace period, if the player was in it.
      if (method === "PUT" && path === "/v1/me/xp") {
        const b = await body(req), xp = b?.xp, to = b?.week ?? week;
        if (!(typeof xp === "number" && Number.isInteger(xp) && xp >= 0 && xp <= MAX_WEEK_XP)) return fail(400, `xp: an integer 0–${MAX_WEEK_XP}`);
        if (to !== week) {
          if (to !== prevWeek(week)) return fail(400, "week: this week or last week");
          if (now() >= weekStart(week) + GRACE_MS || !q.membership.get({ id: p.id, week: to })?.league_id) return fail(409, "week closed");
          q.setXp.run({ id: p.id, week: to, xp });
          return json(placeView(p, week));
        }
        const v = placeView(p, week);
        q.setXp.run({ id: p.id, week, xp });
        // Re-read: the standings include the XP just set (a settling view shows last week's, which this didn't change).
        return json(v.settling ? v : placeView(p, week));
      }
    }

    return fail(404, "not found");
  };
}
