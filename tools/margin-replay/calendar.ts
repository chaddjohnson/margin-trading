// margin-replay — NYSE session dates from the repository's calendar (src/lib/calendar.ts: holidays, early closes and its
// coverage), and the latest session whose data are final.
import { newYorkDateMinute } from '../../src/lib/canonicalPrefix.ts';
import { nyseCalendarCoverage, nyseHolidays } from '../../src/lib/calendar.ts';

export const addDays = (date: string, n: number) =>
  new Date(Date.parse(`${date}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);

export const isSession = (date: string) => {
  if (date < nyseCalendarCoverage.first || date > nyseCalendarCoverage.last)
    throw new Error(`${date} is outside the NYSE calendar coverage ${nyseCalendarCoverage.first} → ${nyseCalendarCoverage.last} (src/lib/calendar.ts)`);

  const day = new Date(`${date}T00:00:00Z`).getUTCDay();

  return day !== 0 && day !== 6 && !nyseHolidays.has(date);
};

export const sessionsBetween = (afterExclusive: string, throughInclusive: string) => {
  const out: string[] = [];

  for (let d = addDays(afterExclusive, 1); d <= throughInclusive; d = addDays(d, 1)) if (isSession(d)) out.push(d);
  return out;
};

// The latest session whose stored rows (extended hours through 19:59 ET) are final at `now`: after 20:00 ET plus the
// provider's 15-minute recent-SIP delay (20:20 ET used); before that, the previous session.
export const defaultThrough = (now: Date) => {
  const { date, minute } = newYorkDateMinute(Math.floor(now.getTime() / 1000));
  let d = minute >= 20 * 60 + 20 ? date : addDays(date, -1);

  while (!isSession(d)) d = addDays(d, -1);
  return d;
};
