// Online league (opt-in): joining a server from the League screen, its standings, leaving, and falling back when it is down.
import { expect, test, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { mockOllama } from "./mockAi";

const SERVER = "https://league.test";

/** A league server with one other player; `down` makes every call fail. */
async function mockLeague(page: Page, state = { down: false }) {
  const reports: number[] = [];
  await page.route(`${SERVER}/**`, async (route) => {
    const req = route.request(), path = new URL(req.url()).pathname;
    if (state.down) return route.fulfill({ status: 503, body: "{}" });
    if (req.method() === "POST" && path === "/v1/players") return route.fulfill({ json: { id: "me1", token: "a".repeat(64) } });
    if (req.method() === "PUT" && path === "/v1/me/xp") {
      const xp = JSON.parse(req.postData() ?? "{}").xp;
      reports.push(xp);
      const standings = [{ id: "p2", name: "Budi", xp: 120 }, { id: "me1", name: "Ada", xp }].sort((a, b) => b.xp - a.xp).map((s, i) => ({ ...s, rank: i + 1 }));
      return route.fulfill({ json: { id: 7, week: "2026-11-30", tier: 2, endsAt: new Date(Date.now() + 3 * 86_400_000).toISOString(), zones: { up: 3, down: 3 }, standings, me: { id: "me1", rank: standings.findIndex((s) => s.id === "me1") + 1, last: null } } });
    }
    return route.fulfill({ status: 404, body: "{}" });
  });
  return reports;
}

async function onboard(page: Page) {
  await page.goto("/");
  await page.getByLabel("Name").fill("Ada");
  await page.getByLabel("First course").selectOption("es");
  await page.getByRole("button", { name: "Create profile" }).click();
  await page.getByRole("dialog", { name: "AI provider" }).getByRole("radio", { name: /Ollama/ }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Save", exact: true }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Cancel" }).click();
}

test("join an online league, see real players, leave again", async ({ page }) => {
  await mockOllama(page);
  const reports = await mockLeague(page);
  await onboard(page);
  await page.goto("/#league");
  await expect(page.getByText("Play with real learners")).toBeVisible();

  await page.getByRole("button", { name: "Join", exact: true }).click();
  const sheet = page.getByRole("dialog");
  await expect(sheet.getByText(/profile name \(Ada\)/)).toBeVisible();
  await sheet.getByLabel("League server address").fill("league.test/");
  await sheet.getByRole("button", { name: "Join", exact: true }).click();

  await expect(page.getByText("Online league", { exact: true })).toBeVisible();
  await expect(page.locator(".card .league-row")).toHaveCount(2);
  await expect(page.locator(".card .league-row").first()).toContainText("Budi");
  await expect(page.getByRole("heading", { level: 1, name: "Sapling League" })).toBeVisible(); // tier 2 from the server
  expect(reports[0]).toBe(0);
  const axe = await new AxeBuilder({ page }).exclude(".toast").disableRules(["color-contrast"]).analyze();
  expect(axe.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`)).toEqual([]);

  await page.getByRole("button", { name: "Leave" }).click();
  await expect(page.getByText("Play with real learners")).toBeVisible();
  await expect(page.locator(".card .league-row")).toHaveCount(10); // simulated rivals again
});

test("a server that is down falls back to simulated rivals", async ({ page }) => {
  await mockOllama(page);
  const state = { down: false };
  await mockLeague(page, state);
  await onboard(page);
  await page.goto("/#league");
  await page.getByRole("button", { name: "Join", exact: true }).click();
  await page.getByRole("dialog").getByLabel("League server address").fill(SERVER);
  await page.getByRole("dialog").getByRole("button", { name: "Join", exact: true }).click();
  await expect(page.locator(".card .league-row")).toHaveCount(2);

  state.down = true;
  await page.reload();
  await expect(page.getByText(/Can't reach the league server/)).toBeVisible();
  await expect(page.locator(".card .league-row")).toHaveCount(10);
});
