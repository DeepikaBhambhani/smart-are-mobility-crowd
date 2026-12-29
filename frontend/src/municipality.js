// What the municipality can do on a busy day. The tasks are our suggestions.
import { busyWindows } from './advice.js';
import { toForecast } from './forecast.js';
import { fullFrom, fullWindows, hasTimetable } from './parking.js';

export function municipalityPlan(scenario, lang = 'en', real = false) {
  const s = (en, sv) => (lang === 'sv' ? sv : en);
  const areas = scenario.mobility.zones.map(zone => {
    const forecast = toForecast(zone);
    return {
      id: zone.zone,
      peak: forecast.peak,
      windows: forecast.peak.level === 'low' ? [] : busyWindows(forecast),
    };
  });
  const windows = areas.flatMap(a => a.windows).sort();
  const full = fullFrom(scenario.mobility.zones);
  const tasks = [];
  if (windows.length) {
    const end = windows
      .map(w => w[1])
      .sort()
      .at(-1);
    tasks.push(
      s(
        `Clear snow and empty bins before ${windows[0][0]}, and empty the bins again after ${end}.`,
        `Ploga och töm papperskorgar före ${windows[0][0]}, och töm papperskorgarna igen efter ${end}.`,
      ),
    );
  }
  if (full)
    tasks.push(
      s(
        `Show drivers the way to the free parking in Duved and Tegefjäll before ${full}.`,
        `Visa bilister till gratisparkeringen i Duved och Tegefjäll före ${full}.`,
      ),
    );
  if (full) {
    // Drivers sent to Duved and Tegefjäll need a seat on the bus back to the lifts.
    const times = fullWindows(scenario.mobility.zones)
      .map(w => w.join(s(' to ', ' till ')))
      .join(s(' and ', ' och '));
    const bus = hasTimetable(scenario.date)
      ? s('extra departures on ski bus 702', 'extra avgångar på skidbuss 702')
      : s('extra ski buses', 'extra skidbussar');
    tasks.push(
      s(
        `Plan ${bus} from Duved and Tegefjäll, ${times}, when parking in the village may be full.`,
        `Planera ${bus} från Duved och Tegefjäll, klockan ${times}, när parkeringen i byn kan vara full.`,
      ),
    );
  }
  if (scenario.day.travel)
    tasks.push(
      s(
        'Many people arrive or go home. Have extra staff at the station area.',
        'Många kommer eller åker hem. Ha extra personal vid stationsområdet.',
      ),
    );
  if (scenario.mobility.capacity_running < 0.5)
    tasks.push(
      s(
        `The big lifts by the village ${real ? 'are stopped' : 'may stop'}. Tell visitors early, and plan for more people in the village.`,
        `De stora liftarna vid byn ${real ? 'står' : 'kan stå'} still. Berätta det tidigt för besökarna och räkna med mer folk i byn.`,
      ),
    );
  if (!tasks.length) tasks.push(s('Normal service is enough.', 'Vanlig drift räcker.'));
  const busiest = areas.reduce((a, b) => (b.peak.index > a.peak.index ? b : a));
  const same = areas.every(a => a.peak.index === busiest.peak.index);
  return { areas, tasks, busiest, same, full };
}

// The busiest of the coming days, and the area it is about.
export function busiestDay(week) {
  return week
    .flatMap(({ date, zones }) => Object.entries(zones).map(([area, index]) => ({ date, area, index })))
    .reduce((a, b) => (b.index > a.index ? b : a));
}
