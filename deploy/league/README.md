# League server

An optional server for weekly leagues against real learners. The app works without it: until a learner joins from the League screen, their rivals are simulated on the device. Code: [`server/league.ts`](../../server/league.ts).

## What it stores

Per player: a random id, a hash of their token, the profile name and app language they joined with, and their tier. Per week: which league they were in and their XP. Nothing else is sent by the app.

## Deploy on a VPS

Requires Docker Compose and a domain whose DNS A/AAAA record points at the VPS. Ports 80 and 443 must be open: Caddy gets a Let's Encrypt certificate on first start.

```sh
git clone <this repo> && cd tigolingo/deploy/league
cp .env.example .env
# Edit .env: set LEAGUE_DOMAIN, e.g. league.example.com
docker compose up -d --build
curl https://league.example.com/health   # {"ok":true}
```

Learners then press **Join** on the League screen and enter `https://league.example.com`. To pre-fill that address, build the app with `VITE_LEAGUE_URL=https://league.example.com`.

### With your own reverse proxy

If nginx or another proxy already uses ports 80/443, start only the server and proxy to `127.0.0.1:8787` (`LEAGUE_LOCAL_PORT` in `.env`):

```sh
docker compose up -d --build league
```

## Operating it

- Data lives in the `league-data` volume (SQLite, `/data/league.db`). Back it up with
  `docker compose exec league bun -e 'new (require("bun:sqlite").Database)("/data/league.db").exec("VACUUM INTO \"/data/backup.db\"")'`
  then `docker compose cp league:/data/backup.db .`
- Update: `git pull && docker compose up -d --build`.
- Logs: `docker compose logs -f`.

## Limits

- XP is reported by the app and trusted, up to 50,000 a week. There are no accounts to ban and no rate limiting; put the server behind a proxy with rate limits if it is public.
- A lost token (app data cleared) means a new player; the old one stays in last week's standings.
- Weeks run Monday to Sunday in UTC for everyone. Last week's XP is still taken until Monday 02:00 UTC (a phone that was offline at midnight); results are settled after that, so for those two hours last week's players see its final standings.
- Who moves depends on the league's size: at most a third each way, so a full league (10) moves 3 up and 3 down, and a lone player or a pair moves nowhere. With few players on a server, promotion is slow.
- The schema is versioned (`PRAGMA user_version`); a newer server migrates the database on start, and an older one refuses a newer database.

## API

| Method | Path | |
|---|---|---|
| `POST` | `/v1/players` | `{name, lang}` → `{id, token}` |
| `GET` | `/v1/leagues?week=&tier=` | Leagues of a week, with member counts |
| `GET` | `/v1/leagues/:id` | One league's standings |
| `GET` | `/v1/me/league` | Bearer token: this week's league, joining one on first call |
| `PUT` | `/v1/me/xp` | Bearer token: `{xp, week?}`, a week's total so far (default this week; last week until 02:00 UTC Monday, else 409); never goes down |
| `GET` | `/health` | `{ok: true}` |

Tests: `bun run test:server`. Locally: `bun run server` (port 8787, `league.db` in the working directory).
