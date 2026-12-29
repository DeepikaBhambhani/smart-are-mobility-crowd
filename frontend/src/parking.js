// When parking fills up, and how to get there and back without it.
// Parking rules are SkiStar's and bus times are Länstrafiken's, both read in December 2026.
export const SOURCES = {
  parking: 'https://skistar.com/en/ski-destinations/are/winter-in-are/travelling-here/park-in-are',
  bus: 'https://skistar.com/en/ski-destinations/are/winter-in-are/services/ski-bus/',
};
const TIMETABLE = { from: '2026-12-18', to: '2027-03-13' };
// Our guess: parking is full once it is as busy as the busiest hour of a normal weekend day.
const FULL_AT = 100;

export const hasTimetable = date => date >= TIMETABLE.from && date <= TIMETABLE.to;

// Skiers and village visitors share the same car parks, so the first area to fill up decides.
export function fullFrom(zones) {
  const hours = zones
    .filter(z => z.zone !== 'station')
    .flatMap(z => z.hours.filter(h => h.index >= FULL_AT).map(h => h.hour));
  return hours.sort()[0] ?? null;
}

// Runs of hours when parking may be full, as [start, end] times.
export function fullWindows(zones) {
  const hours = [
    ...new Set(
      zones
        .filter(z => z.zone !== 'station')
        .flatMap(z => z.hours.filter(h => h.index >= FULL_AT).map(h => Number(h.hour.slice(0, 2)))),
    ),
  ].sort((a, b) => a - b);
  const time = h => `${String(h).padStart(2, '0')}:00`;
  const windows = [];
  for (const h of hours) {
    if (windows.length && windows.at(-1)[1] === h) windows.at(-1)[1] = h + 1;
    else windows.push([h, h + 1]);
  }
  return windows.map(w => w.map(time));
}

export function parkingAdvice(scenario, role, lang = 'en') {
  const s = (en, sv) => (lang === 'sv' ? sv : en);
  const full = fullFrom(scenario.mobility.zones);
  if (!full)
    return {
      headline: s('Parking should be fine all day', 'Det bör finnas parkering hela dagen'),
      action: s('Park where it suits you', 'Parkera där det passar dig'),
    };
  const duved = scenario.areas.find(a => a.key === 'duved');
  const skiDuved = scenario.mobility.capacity_running < 0.5 && duved?.lifts_open > 0;
  const visitor = skiDuved
    ? s(
        'Park for free in Duved or Tegefjäll and ski there',
        'Parkera gratis i Duved eller Tegefjäll och åk där',
      )
    : hasTimetable(scenario.date)
      ? s(
          `Arrive before ${full}, or park for free in Duved or Tegefjäll and take ski bus 702`,
          `Kom före ${full}, eller parkera gratis i Duved eller Tegefjäll och ta skidbuss 702`,
        )
      : s(
          `Arrive before ${full}, or park for free in Duved or Tegefjäll`,
          `Kom före ${full}, eller parkera gratis i Duved eller Tegefjäll`,
        );
  return {
    headline: s(
      `Parking in Åre village may be full from ${full}`,
      `Parkeringen i Åre by kan vara full från ${full}`,
    ),
    action: {
      visitor,
      business: s(`Get deliveries in before ${full}`, `Ta emot leveranser före ${full}`),
      municipality: s(
        `Show drivers the way to Duved and Tegefjäll before ${full}`,
        `Visa bilister till Duved och Tegefjäll före ${full}`,
      ),
    }[role],
  };
}
