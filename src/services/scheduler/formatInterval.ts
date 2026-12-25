const MIN = 60_000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;

// Short label for how long until a card comes back, for the rating buttons: "10 min", "3 days".
export function formatInterval(ms: number): string {
  const n = (value: number, unit: string, plural = `${unit}s`) =>
    `${value} ${value === 1 ? unit : plural}`;

  if (ms < HOUR) return `${Math.max(1, Math.round(ms / MIN))} min`;
  if (ms < DAY) return `${Math.round(ms / HOUR)} h`;
  const days = Math.round(ms / DAY);
  if (days < 30) return n(days, 'day');
  if (days < 365) return n(Math.round(days / 30), 'month');
  return n(Math.round(days / 365), 'year');
}
