import test from 'node:test';
import assert from 'node:assert/strict';
import { busiestDay, municipalityPlan } from './municipality.js';

const PROFILE = [55, 80, 100, 95, 85, 75, 80, 100, 90, 60];
const day = ({
  station = 80,
  village = 80,
  slopes = 80,
  running = 1,
  travel = false,
  date = '2027-01-02',
} = {}) => ({
  date,
  day: { travel },
  mobility: {
    capacity_running: running,
    zones: Object.entries({ station, village, slopes }).map(([zone, level]) => ({
      zone,
      hours: PROFILE.map((v, i) => ({
        hour: `${String(8 + i).padStart(2, '0')}:00`,
        index: Math.round((v * level) / 100),
      })),
    })),
  },
});

test('a normal weekday needs nothing extra', () => {
  const { tasks, same } = municipalityPlan(day());
  assert.deepEqual(tasks, ['Normal service is enough.']);
  assert.equal(same, true);
});

test('a busy day gives times for snow, bins and parking', () => {
  const { tasks, busiest, full } = municipalityPlan(day({ station: 130, village: 143, slopes: 117 }));
  assert.equal(busiest.id, 'village');
  assert.equal(full, '09:00');
  assert.match(tasks[0], /before 10:00, .* after 17:00/);
  assert.match(tasks[1], /Duved and Tegefjäll before 09:00/);
  assert.match(tasks[2], /ski bus 702 from Duved and Tegefjäll, 09:00 to 17:00,/);
  assert.equal(tasks.length, 3);
});

test('outside the timetable dates the bus task names no line', () => {
  const { tasks } = municipalityPlan(day({ village: 143, date: '2027-04-01' }));
  assert.match(tasks[2], /Plan extra ski buses from Duved/);
});

test('travel days and stopped lifts add their own task', () => {
  const plan = municipalityPlan(day({ station: 150, village: 195, slopes: 40, running: 0.3, travel: true }));
  assert.match(plan.tasks[3], /station area/);
  assert.match(plan.tasks[4], /may stop/);
  assert.deepEqual(plan.areas.find(a => a.id === 'slopes').windows, []);
});

test('finds the busiest coming day in any area', () => {
  const week = [
    { date: 'a', zones: { station: 130, village: 143 } },
    { date: 'b', zones: { station: 150, village: 124 } },
  ];
  assert.deepEqual(busiestDay(week), { date: 'b', area: 'station', index: 150 });
});
