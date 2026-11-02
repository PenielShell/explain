/**
 * Which deadlines are due a reminder, and at which lead time.
 *
 * Thresholds, not exact dates. The first version matched `due_on` exactly to
 * today+7 or today+2, which failed in two ordinary cases: a reminder was lost
 * for good if the job missed its run that day, and a letter saved *inside* the
 * window never got one at all - which is precisely the letter whose deadline
 * is most urgent.
 */

/** Lead times in days. A deadline is reminded about once per bucket. */
export const LEAD_DAYS = [7, 2] as const;

export const LONGEST_LEAD = Math.max(...LEAD_DAYS);

export function isoDateIn(days: number, from: Date = new Date()): string {
  const date = new Date(from);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

/**
 * The hours, in UTC, during which a reminder may actually be sent.
 *
 * The job runs hourly - every run reads the database, which is what stops a
 * free Supabase project being paused for inactivity. But a deadline becomes
 * eligible the moment the UTC date rolls over, so without this the email
 * would go out in the 00:00 hour UTC: one or two in the morning in Berlin.
 *
 * Outside these hours the deadline is left unrecorded, so the next run inside
 * them picks it up. Nothing is lost by waiting; a reminder is useful at
 * breakfast and alarming at 2am.
 */
export const SEND_WINDOW_UTC = {fromHour: 6, untilHour: 19} as const;

/** Whether a reminder may be sent now, rather than waiting for daylight. */
export function isWithinSendWindow(now: Date = new Date()): boolean {
  const hour = now.getUTCHours();
  return hour >= SEND_WINDOW_UTC.fromHour && hour < SEND_WINDOW_UTC.untilHour;
}

export function daysUntil(dueOn: string, today: string): number {
  return Math.round(
    (Date.parse(`${dueOn}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) /
      86_400_000,
  );
}

/**
 * The bucket a deadline falls into, or null when it is still too far off.
 *
 * Smallest bucket wins, so something due tomorrow is treated as urgent rather
 * than merely "within a week".
 */
export function leadBucketFor(daysLeft: number): number | null {
  if (daysLeft < 0) return null;

  for (const lead of [...LEAD_DAYS].sort((a, b) => a - b)) {
    if (daysLeft <= lead) return lead;
  }

  return null;
}
