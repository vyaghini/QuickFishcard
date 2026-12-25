// Reminder times are stored as "HH:MM" in 24-hour local time.

export function makeTime(hour: number, minute: number): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(hour)}:${pad(minute)}`;
}

export function parseTime(value: string): { hour: number; minute: number } | null {
  const m = /^(\d{2}):(\d{2})$/.exec(value);
  if (!m) return null;
  const hour = Number(m[1]);
  const minute = Number(m[2]);
  return hour <= 23 && minute <= 59 ? { hour, minute } : null;
}

/** "20:30" becomes "8:30 PM". */
export function formatTime12h(value: string): string {
  const t = parseTime(value);
  if (!t) return value;
  const suffix = t.hour >= 12 ? 'PM' : 'AM';
  const hour = t.hour % 12 === 0 ? 12 : t.hour % 12;
  return `${hour}:${String(t.minute).padStart(2, '0')} ${suffix}`;
}

/** Adds or removes a time, keeping the list sorted and free of duplicates. */
export function toggleTime(times: string[], value: string): string[] {
  const next = times.includes(value) ? times.filter((t) => t !== value) : [...times, value];
  return next.sort();
}
