import test from 'node:test';
import assert from 'node:assert/strict';
import { defaults, plan } from './demo.js';
import { levelFor, sampleForecast } from './forecast.js';
import { ROLES, advise, busyWindows, lullHour, peakHours } from './advice.js';

const forecast = (over = {}, lang) => {
  const s = { ...defaults, ...over };
  return sampleForecast(plan(s), s, lang);
};

test('forecast has the agreed engine shape', () => {
  const f = forecast();
  assert.deepEqual(Object.keys(f), ['zone', 'date', 'hours', 'peak', 'quietest', 'reasons', 'sources', 'confidence']);
  assert.deepEqual(f.peak, { hour: '10:00', visitors: 480 });
  assert.equal(f.quietest.hour, '08:00');
  assert.deepEqual(f.hours[0], { hour: '08:00', visitors: 264, level: 'low' });
});

test('levels follow the planning limit', () => {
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
  const hours = [['08:00', 10], ['09:00', 50], ['10:00', 20]].map(([hour, visitors]) => ({ hour, visitors, level: 'high' }));
  const f = { hours, peak: hours[1], quietest: hours[0] };
  assert.equal(lullHour(f), null);
  assert.equal(advise(f, 'visitor').action, 'Arrive at 08:00');
});

test('says busiest, not packed, when other hours are packed too', () => {
  const f = forecast({ zone: 'village', day: 'holiday' });
  assert.equal(advise(f, 'visitor').headline, 'Busiest at 10:00 and 15:00');
});

test('never suggests waiting for a packed hour', () => {
  const f = forecast({ day: 'holiday', weather: 'snow', event: 50 });
  assert.equal(f.hours.find(h => h.hour === '13:00').level, 'high');
  assert.equal(advise(f, 'visitor').action, 'Arrive at 08:00');
});

test('advice changes with role, language and how busy it is', () => {
  assert.equal(advise(forecast(), 'visitor').headline, 'Packed at 10:00 and 15:00');
  assert.equal(advise(forecast(), 'visitor').action, 'Arrive at 08:00, or wait until 13:00');
  assert.equal(advise(forecast(), 'business').action, 'Have full staff from 10:00 to 13:00 and 15:00 to 17:00');
  assert.equal(advise(forecast({}, 'sv'), 'visitor', 'sv').headline, 'Fullt klockan 10:00 och 15:00');
  const calm = forecast({ day: 'weekday', weather: 'mild', event: 0 });
  for (const role of ROLES) assert.equal(advise(calm, role).headline, 'Calm all day');
});
