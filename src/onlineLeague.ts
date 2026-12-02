// Online league client (server/league.ts): the API calls and the week arithmetic. Pure module, tested by src/onlineLeague.test.ts.
import { COLORS, weekOf } from "./league.ts";

/** The server refuses more than this (server/league.ts MAX_WEEK_XP). */
export const MAX_WEEK_XP = 50_000;
/** How long after a week ends the server still takes its XP (server/league.ts GRACE_MS). */
export const GRACE_MS = 2 * 3_600_000;

export type Account = { url: string; id: string; token: string };
export type Standing = { rank: number; id: string; name: string; xp: number };
export type LeagueView = {
  id: number; week: string; tier: number; endsAt: string; zones: { up: number; down: number };
  standings: Standing[]; me: { id: string; rank: number; last: "up" | "down" | "stay" | null };
  /** Last week's final standings, shown while its results wait for late XP (the grace period). */
  settling?: boolean;
};

export class LeagueHttpError extends Error {
  status: number;
  constructor(status: number) { super(`league server: HTTP ${status}`); this.status = status; }
}

/** The server's week: Monday in UTC, shared by every player. */
export const serverWeek = (now: number) => weekOf(new Date(now).toISOString().slice(0, 10));

/** XP of the server's week from the per-day log (local days, the nearest match to a UTC week). */
export function weekXp(xpDays: Record<string, number>, week: string) {
  const end = new Date(Date.parse(`${week}T00:00:00Z`) + 7 * 86_400_000).toISOString().slice(0, 10);
  return Object.entries(xpDays).reduce((sum, [d, xp]) => (d >= week && d < end ? sum + xp : sum), 0);
}

/** What to report now: this week's XP, and in the grace period last week's final XP first. */
export function reports(xpDays: Record<string, number>, now: number): { week: string; xp: number }[] {
  const week = serverWeek(now), start = Date.parse(`${week}T00:00:00Z`);
  const out = [{ week, xp: weekXp(xpDays, week) }];
  if (now < start + GRACE_MS) {
    const last = new Date(start - 7 * 86_400_000).toISOString().slice(0, 10);
    out.unshift({ week: last, xp: weekXp(xpDays, last) });
  }
  return out;
}

/** "league.example.com" → "https://league.example.com"; anything that isn't http(s) → null. */
export function normalizeUrl(input: string) {
  const s = input.trim();
  try {
    const u = new URL(/^[a-z]+:\/\//i.test(s) ? s : `https://${s}`);
    return u.protocol === "http:" || u.protocol === "https:" ? `${u.origin}${u.pathname}`.replace(/\/+$/, "") : null;
  } catch { return null; }
}

/** A stable avatar colour for another player. */
export const colorOf = (id: string) => COLORS[[...id].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 0) % COLORS.length];

export function leagueApi(http: typeof fetch) {
  async function call<T>(url: string, init: RequestInit = {}): Promise<T> {
    const res = await http(url, { ...init, headers: { "content-type": "application/json", ...init.headers } });
    if (!res.ok) throw new LeagueHttpError(res.status);
    return res.json() as Promise<T>;
  }
  const auth = (a: Account) => ({ authorization: `Bearer ${a.token}` });
  return {
    register: async (url: string, name: string, lang: string): Promise<Account> => {
      const r = await call<{ id: string; token: string }>(`${url}/v1/players`, { method: "POST", body: JSON.stringify({ name: name.slice(0, 24), lang }) });
      return { url, id: r.id, token: r.token };
    },
    /** Reports a week's XP total (default: this week) and returns the league (joining it on the first call of a week). */
    report: (a: Account, xp: number, week?: string) =>
      call<LeagueView>(`${a.url}/v1/me/xp`, { method: "PUT", headers: auth(a), body: JSON.stringify({ xp: Math.min(xp, MAX_WEEK_XP), ...(week && { week }) }) }),
  };
}
