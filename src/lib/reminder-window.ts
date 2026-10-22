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
