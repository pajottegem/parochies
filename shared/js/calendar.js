// The dated calendar of the pastoral zone (shared/data/calendar.json), turned
// into what the page needs. Pure functions, no DOM access.

import { upcoming, daysBetween } from './schedule.js';

/** A church's weekly schedule plus its own dated entries from the calendar. */
export function scheduleFor(church, calendar) {
  const dated = calendar.celebrations
    .filter((item) => item.place === church.id)
    .map((item) => ({ type: 'eucharist', ...item }));
  return { ...church.schedule, exceptions: [...(church.schedule.exceptions ?? []), ...dated] };
}

/** Everything still to come in the zone: the next 7 days, and the rest of the calendar. */
export function zoneCelebrations(calendar, now) {
  const schedule = { weekly: [], exceptions: calendar.celebrations };
  const days = Math.max(0, daysBetween(now.date, calendar.until) + 1);
  return {
    week: upcoming(schedule, { now, days: Math.min(7, days) }),
    all: upcoming(schedule, { now, days }),
  };
}

/** Feasts and special moments are shown with their own name. */
export const isSpecial = (item) => Boolean(item.feast) || item.type !== 'eucharist';
