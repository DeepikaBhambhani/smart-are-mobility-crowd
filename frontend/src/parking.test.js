import test from 'node:test';
import assert from 'node:assert/strict';
import { fullFrom, fullWindows, hasTimetable, parkingAdvice } from './parking.js';

const PROFILE = [55, 80, 100, 95];
const day = (level, { date = '2026-12-30', running = 1 } = {}) => ({
  date,
  areas: [{ key: 'duved', lifts_open: 9, lifts_expected: 11 }],
  mobility: {
    capacity_running: running,
    zones: ['station', 'village', 'slopes'].map(zone => ({
      zone,
      hours: PROFILE.map((v, i) => ({
        hour: `${String(8 + i).padStart(2, '0')}:00`,
        index: Math.round((v * level) / 100),
      })),
    })),
  },
});

test('parking fills up earlier on busier days', () => {
  assert.equal(fullFrom(day(80).mobility.zones), null);
  assert.equal(fullFrom(day(100).mobility.zones), '10:00');
  assert.equal(fullFrom(day(130).mobility.zones), '09:00');
});

test('each role gets its own advice', () => {
  assert.equal(parkingAdvice(day(80), 'visitor').headline, 'Parking should be fine all day');
  assert.match(parkingAdvice(day(130), 'visitor').action, /^Arrive before 09:00.*ski bus 702$/);
  assert.equal(parkingAdvice(day(130), 'business').action, 'Get deliveries in before 09:00');
  assert.equal(
    parkingAdvice(day(130), 'municipality', 'sv').action,
    'Visa bilister till Duved och Tegefjäll före 09:00',
  );
});

test('sends skiers to Duved when the lifts by the village stop', () => {
  assert.match(parkingAdvice(day(130, { running: 0.3 }), 'visitor').action, /ski there$/);
});

test('never gives bus times outside the timetable', () => {
  assert.equal(hasTimetable('2027-03-13'), true);
  assert.equal(hasTimetable('2027-03-14'), false);
  assert.doesNotMatch(parkingAdvice(day(130, { date: '2027-03-26' }), 'visitor').action, /702/);
});

test('full hours are joined into windows', () => {
  const zone = (id, list) => ({ zone: id, hours: list.map(([hour, index]) => ({ hour, index })) });
  const zones = [
    zone('station', [['08:00', 150]]),
    zone('village', [
      ['09:00', 100],
      ['10:00', 120],
      ['11:00', 90],
      ['15:00', 101],
    ]),
    zone('slopes', [
      ['10:00', 100],
      ['11:00', 99],
    ]),
  ];
  assert.deepEqual(fullWindows(zones), [
    ['09:00', '11:00'],
    ['15:00', '16:00'],
  ]);
  assert.deepEqual(fullWindows([zone('village', [['09:00', 99]])]), []);
});
