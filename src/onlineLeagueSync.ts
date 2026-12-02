// Online league state for the signed-in profile: its account (device setting, per profile), the last league seen and whether the server answered.
// Opt-in: nothing is sent until the learner joins from the League screen. Offline or failing → the simulated league (src/league.ts) shows instead.
import { useSyncExternalStore } from "react";
import { fetch as tauriFetch } from "@tauri-apps/plugin-http";
import { getSetting, isTauri, setSetting } from "./db";
import { leagueApi, LeagueHttpError, reports, type Account, type LeagueView } from "./onlineLeague";
import type { Stats } from "./progress";

export type OnlineState = { profileId: number | null; account: Account | null; view: LeagueView | null; error: boolean };

const api = leagueApi((isTauri ? tauriFetch : window.fetch.bind(window)) as typeof fetch);
const KEY = (profileId: number) => `league.online.${profileId}`;
/** The server this build suggests (VITE_LEAGUE_URL at build time); the learner can type another. */
export const DEFAULT_LEAGUE_URL: string = import.meta.env.VITE_LEAGUE_URL ?? "";

let state: OnlineState = { profileId: null, account: null, view: null, error: false };
const subs = new Set<() => void>();
const set = (p: Partial<OnlineState>) => { state = { ...state, ...p }; subs.forEach((f) => f()); };
export const useOnlineLeague = () => useSyncExternalStore((cb) => { subs.add(cb); return () => { subs.delete(cb); }; }, () => state);

async function load(profileId: number) {
  if (state.profileId === profileId) return;
  const raw = await getSetting(KEY(profileId));
  let account: Account | null = null;
  try { account = raw ? JSON.parse(raw) : null; } catch { /* a broken setting is the same as none */ }
  set({ profileId, account, view: null, error: false });
}

/** Today's XP counts too: profiles from before #31 have it only in todayXp. */
const xpDays = (s: Stats) => ({ [s.day]: s.todayXp, ...s.xpDays });

/** Reports this week's XP (and, just after a week ends, last week's final XP) and refreshes the standings.
 *  A token the server no longer knows ends the membership. */
export async function syncLeague(profileId: number, s: Stats) {
  await load(profileId);
  const account = state.account;
  if (!account) return;
  try {
    const rest = reports(xpDays(s), Date.now()), cur = rest.pop()!; // this week goes last: its answer is the view
    // Last week: 409 = closed, or this player wasn't in it; nothing to do either way.
    for (const r of rest) await api.report(account, r.xp, r.week).catch((e) => { if (!(e instanceof LeagueHttpError && e.status === 409)) throw e; });
    const view = await api.report(account, cur.xp);
    if (state.account === account) set({ view, error: false });
  } catch (e) {
    if (state.account !== account) return;
    if (e instanceof LeagueHttpError && e.status === 401) await leaveLeague(profileId);
    else set({ error: true });
  }
}

let timer: ReturnType<typeof setTimeout> | undefined;
/** After XP is earned: one report a few seconds later, not one per answer. */
export function syncLeagueSoon(profileId: number, s: Stats) {
  clearTimeout(timer);
  timer = setTimeout(() => void syncLeague(profileId, s), 3000);
}

export async function joinLeague(profileId: number, url: string, name: string, lang: string, s: Stats) {
  const account = await api.register(url, name, lang);
  await setSetting(KEY(profileId), JSON.stringify(account));
  set({ profileId, account, view: null, error: false });
  await syncLeague(profileId, s);
}

export async function leaveLeague(profileId: number) {
  await setSetting(KEY(profileId), null);
  if (state.profileId === profileId) set({ account: null, view: null, error: false });
}
