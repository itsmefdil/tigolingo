// Entry point: `bun run server`. Settings come from the environment.
import { createLeagueServer, MAX_BODY, openDb } from "./league.ts";

const port = Number(process.env.LEAGUE_PORT ?? 8787);
const db = openDb(process.env.LEAGUE_DB ?? "league.db");
const fetch = createLeagueServer(db, { origin: process.env.LEAGUE_ORIGIN ?? "*" });

// maxRequestBodySize: Bun refuses a larger body itself (its default is 128 MB), with or without a proxy in front.
const server = Bun.serve({ port, hostname: process.env.LEAGUE_HOST ?? "127.0.0.1", fetch, maxRequestBodySize: MAX_BODY });
console.log(`League server on ${server.url}`);

// `docker compose down` sends SIGTERM: stop taking requests and close the database cleanly (WAL checkpoint).
for (const sig of ["SIGTERM", "SIGINT"] as const) process.on(sig, () => { server.stop(); db.close(); process.exit(0); });
