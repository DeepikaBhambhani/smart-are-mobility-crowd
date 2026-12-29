import test from 'node:test';
import assert from 'node:assert/strict';
import { levelFor, toForecast } from './forecast.js';
import { ROLES, advise, busyWindows, liftAdvice, lullHour, peakHours } from './advice.js';

// Station area on a weekend with a 20% event uplift.
const VISITORS = [264, 384, 480, 456, 408, 360, 384, 480, 432, 288];
const forecast = (visitors = VISITORS, capacity = 480) => toForecast({
  capacity, hours: visitors.map((v, i) => ({ hour: `${String(8 + i).padStart(2, '0')}:00`, visitors: v })),
});

test('finds the busiest and quietest hour', () => {
  const f = forecast();
  assert.deepEqual(f.peak, { hour: '10:00', visitors: 480, level: 'high' });
  assert.equal(f.quietest.hour, '08:00');
});

test('levels follow the limit', () => {
  assert.equal(levelFor(100, 100), 'high');
  assert.equal(levelFor(75, 100), 'medium');
  assert.equal(levelFor(74, 100), 'low');
});

test('finds both peaks, the lull between them and the busy windows', () => {
  const f = forecast();
  assert.deepEqual(peakHours(f), ['10:00', '15:00']);
  assert.equal(lullHour(f), '13:00');
  assert.deepEqual(busyWindows(f), [['10:00', '13:00'], ['15:00', '17:00']]);
});

test('a single peak has no lull', () => {
  const f = forecast([10, 50, 20], 40);
  assert.equal(lullHour(f), null);
  assert.equal(advise(f, 'visitor').action, 'Arrive at 08:00');
});

test('says busiest, not packed, when other hours are packed too', () => {
  assert.equal(advise(forecast(VISITORS, 400), 'visitor').headline, 'Busiest at 10:00 and 15:00');
});

test('never suggests waiting for a packed hour', () => {
  assert.equal(advise(forecast(VISITORS, 300), 'visitor').action, 'Arrive at 08:00');
});

test('advice changes with role, language and how busy it is', () => {
  assert.equal(advise(forecast(), 'visitor').headline, 'Packed at 10:00 and 15:00');
  assert.equal(advise(forecast(), 'visitor').action, 'Arrive at 08:00, or wait until 13:00');
  assert.equal(advise(forecast(), 'business').action, 'Have full staff from 10:00 to 13:00 and 15:00 to 17:00');
  assert.equal(advise(forecast(), 'visitor', 'sv').headline, 'Fullt klockan 10:00 och 15:00');
  for (const role of ROLES) assert.equal(advise(forecast(VISITORS, 900), role).headline, 'Calm all day');
});

test('stopped lifts send skiers to the area with most lifts running', () => {
  const areas = [
    { key: 'areby', name: 'Åre By', lifts_open: 11, lifts_expected: 16 },
    { key: 'bjornen', name: 'Åre Björnen', lifts_open: 13, lifts_expected: 13 },
    { key: 'duved', name: 'Duved/Tegefjäll', lifts_open: 9, lifts_expected: 11 },
  ];
  assert.equal(liftAdvice({ areas }, 'visitor').action, 'Ski somewhere else: Åre Björnen has 13 of 13 lifts running');
  assert.equal(liftAdvice({ areas: [] }, 'visitor').action, 'Wait with the skiing');
});
