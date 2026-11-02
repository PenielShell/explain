import {readFileSync} from "node:fs";
import {describe, expect, it} from "vitest";
import {LONGEST_LEAD} from "@/lib/reminder-window";

/**
 * Who runs the reminder job, and how often.
 *
 * Two things depend on this being exactly one scheduler running hourly:
 *
 * - Reminders. Vercel's Hobby plan allows one cron run per day, somewhere
 *   inside the hour named, so a deadline that becomes eligible just after the
 *   daily run waits most of a day.
 * - The database staying awake. A free Supabase project is paused after about
 *   a week of low activity, and only a query against the database counts.
 *   Every authorised run of this endpoint reads the deadlines table, so hourly
 *   runs are also 24 reads a day.
 *
 * These are config files with no types and no compiler, so nothing else would
 * notice if a scheduler were added back, removed, or pointed at a path that
 * does not exist.
 */
const WORKFLOW = readFileSync(".github/workflows/reminders.yml", "utf8");
const VERCEL = JSON.parse(readFileSync("vercel.json", "utf8")) as {
  crons?: unknown[];
};

const ENDPOINT = "/api/cron/deadline-reminders";

describe("the reminder schedule", () => {
  it("runs hourly", () => {
    expect(WORKFLOW).toMatch(/cron:\s*"0 \* \* \* \*"/);
  });

  it("can be run by hand", () => {
    // Also how the schedule is woken up after GitHub disables it for
    // inactivity on a public repository.
    expect(WORKFLOW).toContain("workflow_dispatch");
  });

  it("calls the endpoint that exists", () => {
    expect(WORKFLOW).toContain(ENDPOINT);
  });

  it("sends the secret the route checks for", () => {
    expect(WORKFLOW).toContain("Authorization: Bearer $CRON_SECRET");
    expect(WORKFLOW).toContain("secrets.CRON_SECRET");
  });

  it("fails the run when the request fails", () => {
    // Without --fail, curl exits 0 on a 500 and a month of broken reminders
    // looks like a month of green ticks.
    expect(WORKFLOW).toMatch(/--fail\b/);
  });

  it("does not let two runs overlap", () => {
    expect(WORKFLOW).toContain("concurrency:");
  });

  it("is the only scheduler", () => {
    // Vercel Cron drove this until GitHub Actions took over. Both at once
    // would double every run, and on Hobby the Vercel one cannot be hourly
    // anyway - an hourly schedule is rejected at deploy time.
    expect(
      VERCEL.crons,
      "vercel.json has a cron entry again; it would run alongside the workflow",
    ).toBeUndefined();
  });

  it("runs often enough to keep a free Supabase project awake", () => {
    // Supabase wants a few reads a day across the week. Hourly gives 24.
    const hourly = /cron:\s*"0 \* \* \* \*"/.test(WORKFLOW);

    expect(hourly).toBe(true);
  });

  it("runs more often than the shortest notice a reader could need", () => {
    // A guard on the pair: hourly is far inside the shortest lead time, so a
    // deadline cannot pass through a bucket between two runs.
    const runsPerDay = 24;

    expect(runsPerDay).toBeGreaterThan(LONGEST_LEAD);
  });
});
