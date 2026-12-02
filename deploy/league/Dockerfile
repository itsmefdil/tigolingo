# League server (server/league.ts). Build from the repo root: see compose.yaml.
FROM oven/bun:1.3.14-alpine
WORKDIR /app
COPY server/league.ts server/main.ts server/
COPY src/league.ts src/
RUN mkdir /data && chown bun:bun /data
USER bun
ENV LEAGUE_HOST=0.0.0.0 LEAGUE_PORT=8787 LEAGUE_DB=/data/league.db
VOLUME /data
EXPOSE 8787
HEALTHCHECK --interval=30s --timeout=3s CMD wget -qO- http://127.0.0.1:8787/health || exit 1
CMD ["bun", "server/main.ts"]
