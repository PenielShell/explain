import {describe, expect, it} from "vitest";
import {
  LEAD_DAYS,
  LONGEST_LEAD,
  SEND_WINDOW_UTC,
  daysUntil,
  isWithinSendWindow,
  isoDateIn,
  leadBucketFor,
} from "@/lib/reminder-window";

describe("daysUntil", () => {
  it("counts whole days between two dates", () => {
    expect(daysUntil("2026-10-29", "2026-10-22")).toBe(7);
    expect(daysUntil("2026-10-22", "2026-10-22")).toBe(0);
    expect(daysUntil("2026-10-20", "2026-10-22")).toBe(-2);
  });

  it("is not thrown off by a month boundary", () => {
    expect(daysUntil("2026-11-04", "2026-10-22")).toBe(13);
  });

  it("is not thrown off by a daylight saving change", () => {
    // Europe/Berlin leaves summer time on 2026-10-25. Counting in UTC rather
    // than local time keeps this at a whole number of days.
    expect(daysUntil("2026-10-26", "2026-10-24")).toBe(2);
  });
});

describe("leadBucketFor", () => {
  it("puts a deadline a week out in the 7 day bucket", () => {
    expect(leadBucketFor(7)).toBe(7);
    expect(leadBucketFor(5)).toBe(7);
    expect(leadBucketFor(3)).toBe(7);
  });

  it("puts anything closer in the 2 day bucket", () => {
    expect(leadBucketFor(2)).toBe(2);
    expect(leadBucketFor(1)).toBe(2);
  });

  it("still reminds about something due today", () => {
    // Regression: a letter saved the day before its deadline used to fall
    // between the exact-date matches and get nothing at all.
    expect(leadBucketFor(0)).toBe(2);
  });

  it("stays quiet about something further off than the longest lead", () => {
    expect(leadBucketFor(8)).toBeNull();
    expect(leadBucketFor(13)).toBeNull();
  });

  it("stays quiet about something overdue", () => {
    // A reminder after the fact is only distressing.
    expect(leadBucketFor(-1)).toBeNull();
  });

  it("prefers the smaller bucket, so urgency wins", () => {
    for (const days of [0, 1, 2]) expect(leadBucketFor(days)).toBe(2);
  });
});

describe("the window the job queries", () => {
  it("reaches exactly as far as the longest lead time", () => {
    expect(LONGEST_LEAD).toBe(Math.max(...LEAD_DAYS));

    const from = new Date("2026-10-22T09:00:00Z");
    expect(isoDateIn(0, from)).toBe("2026-10-22");
    expect(isoDateIn(LONGEST_LEAD, from)).toBe("2026-10-29");
  });

  it("covers every day in between, so a missed run is caught up", () => {
    const today = "2026-10-22";
    const covered: number[] = [];

    for (let day = 0; day <= LONGEST_LEAD; day++) {
      const due = isoDateIn(day, new Date(`${today}T09:00:00Z`));
      if (leadBucketFor(daysUntil(due, today)) !== null) covered.push(day);
    }

    // Every day from today to the horizon gets a bucket; nothing falls through.
    expect(covered).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
  });
});

describe("isWithinSendWindow", () => {
  const at = (hourUtc: number) =>
    new Date(Date.UTC(2026, 10, 2, hourUtc, 30, 0));

  it("sends during the day", () => {
    for (const hour of [6, 9, 12, 15, 18]) {
      expect(isWithinSendWindow(at(hour)), `${hour}:30 UTC`).toBe(true);
    }
  });

  it("holds back overnight", () => {
    // The hours a reminder would otherwise land in: a deadline becomes
    // eligible the moment the UTC date rolls over.
    for (const hour of [0, 1, 2, 3, 4, 5, 19, 20, 23]) {
      expect(isWithinSendWindow(at(hour)), `${hour}:30 UTC`).toBe(false);
    }
  });

  it("opens on the hour it says and closes on the hour it says", () => {
    expect(isWithinSendWindow(new Date(Date.UTC(2026, 10, 2, 5, 59)))).toBe(
      false,
    );
    expect(isWithinSendWindow(new Date(Date.UTC(2026, 10, 2, 6, 0)))).toBe(true);
    expect(isWithinSendWindow(new Date(Date.UTC(2026, 10, 2, 18, 59)))).toBe(
      true,
    );
    expect(isWithinSendWindow(new Date(Date.UTC(2026, 10, 2, 19, 0)))).toBe(
      false,
    );
  });

  it("covers a civilised range in Berlin, in both winter and summer", () => {
    // Berlin is UTC+1 in winter and UTC+2 in summer, so the window lands at
    // 07:00-20:00 and 08:00-21:00 local. Neither wakes anyone.
    expect(SEND_WINDOW_UTC.fromHour + 1).toBeGreaterThanOrEqual(7);
    expect(SEND_WINDOW_UTC.untilHour + 2).toBeLessThanOrEqual(21);
  });

  it("leaves enough hours that a deferred reminder still goes out same day", () => {
    const hours = SEND_WINDOW_UTC.untilHour - SEND_WINDOW_UTC.fromHour;

    expect(hours).toBeGreaterThanOrEqual(8);
  });
});
