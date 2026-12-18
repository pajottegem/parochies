// Checks the calendar data and how it combines with the weekly schedule.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { scheduleFor, zoneCelebrations, isSpecial } from '../shared/js/calendar.js';
import { upcoming, weekdayOf, addDays } from '../shared/js/schedule.js';
import { seriesIcs } from '../shared/js/ics.js';

const load = (file) => JSON.parse(readFileSync(new URL(`../shared/${file}`, import.meta.url)));
const calendar = load('data/calendar.json');
const { churches } = load('data/churches.json');
const herfelingen = churches.find((c) => c.id === 'herfelingen');
const church = { ...herfelingen, schedule: scheduleFor(herfelingen, calendar) };

const WEEKDAYS = ['zondag', 'maandag', 'dinsdag', 'woensdag', 'donderdag', 'vrijdag', 'zaterdag'];

test('every entry has the right weekday, lies inside the period and has a known place', () => {
  const places = new Set([...churches.map((c) => c.id), ...Object.keys(calendar.places), undefined]);
  for (const item of calendar.celebrations) {
    const label = `${item.date} ${item.time} ${item.place}`;
    assert.equal(item.day, WEEKDAYS[weekdayOf(item.date)], label);
    assert.ok(item.date >= calendar.from && item.date <= calendar.until, label);
    assert.ok(places.has(item.place), label);
  }
  const keys = calendar.celebrations.map((i) => `${i.date} ${i.time} ${i.place}`);
  assert.equal(new Set(keys).size, keys.length, 'duplicate entry');
});

test('every name used by the calendar is translated', () => {
  for (const lang of ['nl', 'fr']) {
    const texts = load(`i18n/${lang}.json`);
    for (const item of calendar.celebrations) {
      assert.ok(texts[`type.${item.type ?? 'eucharist'}`], `${lang} type.${item.type}`);
      if (item.feast) assert.ok(texts[`feast.${item.feast}`], `${lang} feast.${item.feast}`);
    }
  }
});

// If the parish skips a Sunday, add { "date": …, "cancel": true } to churches.json.
test('each Sunday of the period has the regular Mass in the calendar, or is cancelled', () => {
  for (let date = calendar.from; date <= calendar.until; date = addDays(date, 1)) {
    if (weekdayOf(date) !== 0) continue;
    const listed = calendar.celebrations.some((i) => i.date === date && i.time === '10:45' && i.place === 'herfelingen');
    const cancelled = herfelingen.schedule.exceptions.some((e) => e.date === date && e.cancel);
    assert.ok(listed || cancelled, date);
  }
});

test('Herfelingen shows each Sunday once, plus feasts and special moments', () => {
  const items = upcoming(church.schedule, { now: { date: '2026-12-18', time: '09:00' }, days: 60 });
  assert.deepEqual(items.map((i) => `${i.date} ${i.time}${isSpecial(i) ? ` ${i.feast ?? i.type}` : ''}`), [
    '2026-12-20 10:45', '2026-12-25 10:45 kerstmis', '2026-12-27 10:45',
    '2027-01-01 10:45 nieuwjaar', '2027-01-03 10:45', '2027-01-10 10:45', '2027-01-17 10:45',
    '2027-01-24 10:45', '2027-01-31 10:45', '2027-02-06 16:00 kinderzegen', '2027-02-07 10:45',
    '2027-02-14 10:45',
  ]);
});

test('the zone lists the next 7 days, then nothing once the calendar has ended', () => {
  const { week, all } = zoneCelebrations(calendar, { date: '2026-12-19', time: '09:00' });
  assert.equal(week[0].date, '2026-12-19');
  assert.equal(week.at(-1).date, '2026-12-25');
  assert.equal(all.at(-1).date, calendar.until);
  assert.deepEqual(zoneCelebrations(calendar, { date: '2027-02-15', time: '09:00' }), { week: [], all: [] });
});

test('the subscribed calendar does not repeat Sundays as extra events', () => {
  const ics = seriesIcs(church, { firstDates: ['2026-12-20'], titleFor: (i) => i.feast ?? i.type, calendarName: 'H' });
  // weekly series + Christmas, New Year and the children's blessing
  assert.equal(ics.match(/BEGIN:VEVENT/g).length, 4);
});
