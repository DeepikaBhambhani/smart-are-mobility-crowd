import test from 'node:test';
import assert from 'node:assert/strict';
import { domainOf, reply } from './assistant.js';
import { venueText } from './venues.js';

const closed = {
  venue_id: 'summit',
  action: 'close',
  normal_covers: 162,
  plan_covers: 0,
  normal_staff: 5,
  plan_staff: 0,
  unserved_covers: 0,
};
const full = {
  venue_id: 'village',
  action: 'increase',
  normal_covers: 202,
  plan_covers: 210,
  normal_staff: 6,
  plan_staff: 6,
  unserved_covers: 81,
};
const steady = {
  venue_id: 'duved',
  action: 'steady',
  normal_covers: 108,
  plan_covers: 108,
  normal_staff: 4,
  plan_staff: 4,
  unserved_covers: 0,
};
const village = {
  zone: 'village',
  hours: [
    { hour: '08:00', index: 66 },
    { hour: '10:00', index: 130 },
  ],
};
const context = {
  scenario: {
    date: '2026-12-30',
    mobility: { capacity_running: 1, zones: [village] },
    venues: [closed, steady],
    all: { lifts_open: 40, lifts_expected: 41 },
    areas: [
      {
        lifts: [
          { name: 'Gondolen', reason: 'wind' },
          { name: 'Bergbanan', reason: '' },
        ],
      },
    ],
  },
  zone: village,
  zoneName: 'Åre station area',
};

test('answers from the numbers on the page', () => {
  assert.match(reply('Where can I park?', context), /may be full from 10:00.*bus 702.*21:18/);
  assert.equal(
    reply('Which lifts are stopped?', { ...context, real: true }),
    '40 of 41 lifts are running. Stopped: Gondolen.',
  );
  assert.equal(reply('Which lifts are stopped?', context), '40 of 41 lifts should run. May stop: Gondolen.');
  assert.match(reply('Staff for lunch?', context), /^High zone restaurant: No lifts expected here/);
  assert.equal(
    reply('När är det lugnt?', { ...context, lang: 'sv' }),
    'Åre station area: Väldigt mycket folk klockan 10:00. Kom klockan 08:00.',
  );
});

test('an unclear question gets the busiest hours', () => {
  assert.match(reply('Hello', context), /^Åre station area: Very busy at 10:00/);
  assert.equal(domainOf('Hello'), 'crowd');
  assert.equal(domainOf('Var kan jag parkera?'), 'mobility');
});

test('restaurant plans mention guests who do not fit', () => {
  const { headline, lines } = venueText(full);
  assert.equal(headline, 'More guests');
  assert.deepEqual(lines, [
    'Prepare 210 lunches instead of 202. Keep 6 staff.',
    '81 more guests than there are seats. Offer takeaway or a longer lunch.',
  ]);
  assert.deepEqual(venueText(steady, 'sv').lines, ['Förbered 108 luncher med 4 i personalen.']);
});
