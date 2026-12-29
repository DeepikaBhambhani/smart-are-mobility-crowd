import test from 'node:test';
import assert from 'node:assert/strict';
import { comparison, levelFor, toForecast } from './forecast.js';
import { ROLES, advise, busyWindows, liftAdvice, lullHour, peakHours } from './advice.js';

// A busy weekend day. 100 is the busiest hour of a normal weekend day.
const DAY = [66, 96, 120, 114, 102, 90, 96, 120, 108, 72];
const forecast = (index = DAY) =>
  toForecast({
    hours: index.map((v, i) => ({ hour: `${String(8 + i).padStart(2, '0')}:00`, index: v })),
  });
const scaled = factor => forecast(DAY.map(v => Math.round(v * factor)));

test('finds the busiest and quietest hour', () => {
  const f = forecast();
  assert.deepEqual(f.peak, { hour: '10:00', index: 120, level: 'high' });
  assert.equal(f.quietest.hour, '08:00');
});

test('levels follow how busy it is', () => {
  assert.equal(levelFor(120), 'high');
  assert.equal(levelFor(90), 'medium');
  assert.equal(levelFor(89), 'low');
});

test('finds both peaks, the lull between them and the busy windows', () => {
  const f = forecast();
  assert.deepEqual(peakHours(f), ['10:00', '15:00']);
  assert.equal(lullHour(f), '13:00');
  assert.deepEqual(busyWindows(f), [
    ['10:00', '13:00'],
    ['15:00', '17:00'],
  ]);
});

test('a single peak has no lull', () => {
  const f = forecast([20, 130, 50]);
  assert.equal(lullHour(f), null);
  assert.equal(advise(f, 'visitor').action, 'Go at 08:00');
});

test('says busiest when other hours are very busy too', () => {
  assert.equal(advise(scaled(1.2), 'visitor').headline, 'Busiest at 10:00 and 15:00');
});

test('never suggests waiting for a very busy hour', () => {
  assert.equal(advise(scaled(1.6), 'visitor').action, 'Go at 08:00');
});

test('advice changes with role, language and how busy it is', () => {
  assert.equal(advise(forecast(), 'visitor').headline, 'Very busy at 10:00 and 15:00');
  assert.equal(advise(forecast(), 'visitor').action, 'Go at 08:00, or wait until 13:00');
  assert.equal(
    advise(forecast(), 'business').action,
    'Have full staff from 10:00 to 13:00 and 15:00 to 17:00',
  );
  assert.equal(advise(forecast(), 'municipality').action, 'Clear snow and empty bins before 10:00');
  assert.equal(advise(forecast(), 'visitor', 'sv').headline, 'Väldigt mycket folk klockan 10:00 och 15:00');
  for (const role of ROLES) assert.equal(advise(scaled(0.5), role).headline, 'Calm all day');
});

test('stopped lifts send skiers to the area with most lifts running', () => {
  const areas = [
    { key: 'areby', name: 'Åre By', lifts_open: 11, lifts_expected: 16 },
    { key: 'bjornen', name: 'Åre Björnen', lifts_open: 13, lifts_expected: 13 },
    { key: 'duved', name: 'Duved/Tegefjäll', lifts_open: 9, lifts_expected: 11 },
  ];
  const known = liftAdvice({ areas }, 'visitor', 'en', true);
  assert.equal(known.headline, 'The big lifts by Åre village are stopped');
  assert.equal(known.action, 'Ski somewhere else: Åre Björnen has 13 of 13 lifts running');
  const expected = liftAdvice({ areas }, 'visitor');
  assert.equal(expected.headline, 'The big lifts by Åre village may stop');
  assert.equal(expected.action, 'Ski somewhere else: Åre Björnen should have 13 of 13 lifts running');
  assert.equal(liftAdvice({ areas: [] }, 'visitor').action, 'Wait with the skiing');
});

test('compares the busiest hour with a normal weekend day', () => {
  assert.equal(comparison(forecast()), 'Very busy, about 20% more people than on a normal weekend day');
  assert.equal(comparison(scaled(0.5), 'sv'), 'Lugnt, ungefär 40 % färre än en vanlig helg');
  assert.equal(comparison(forecast([50, 100])), 'Busy, about the same as a normal weekend day');
});
