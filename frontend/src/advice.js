// Turns a forecast into the one thing each kind of person should do.
export const ROLES = ['visitor', 'resident', 'business'];

const nextHour = hour => `${String(Number(hour.slice(0, 2)) + 1).padStart(2, '0')}:00`;

export function peakHours(forecast) {
  return forecast.hours.filter(h => h.index === forecast.peak.index).map(h => h.hour);
}

// The calmest hour between the first and last peak, for people who cannot go early.
// Never suggests an hour that is very busy as well.
export function lullHour(forecast) {
  const peaks = peakHours(forecast);
  const between = forecast.hours.filter(h => h.hour > peaks[0] && h.hour < peaks.at(-1));
  if (!between.length) return null;
  const lull = between.reduce((a, b) => (b.index < a.index ? b : a));
  return lull.level !== 'high' && lull.index < forecast.peak.index ? lull.hour : null;
}

// Runs of hours at 85% of the peak or more, as [start, end] times.
export function busyWindows(forecast) {
  const windows = [];
  let open = false;
  for (const { hour, index } of forecast.hours) {
    const busy = index >= forecast.peak.index * 0.85;
    if (busy && open) windows.at(-1)[1] = nextHour(hour);
    else if (busy) windows.push([hour, nextHour(hour)]);
    open = busy;
  }
  return windows;
}

// When the big lifts by the village stand still, the hours matter less than where to go.
// Only SkiStar knows for sure, so without their status a lift "may" stop.
export function liftAdvice(scenario, role, lang = 'en', real = false) {
  const sv = lang === 'sv';
  const best = scenario.areas
    .filter(a => ['bjornen', 'duved'].includes(a.key) && a.lifts_open)
    .sort((a, b) => b.lifts_open / b.lifts_expected - a.lifts_open / a.lifts_expected)[0];
  const elsewhere =
    best &&
    (sv
      ? `${best.name} ${real ? 'har' : 'väntas ha'} ${best.lifts_open} av ${best.lifts_expected} liftar igång`
      : `${best.name} ${real ? 'has' : 'should have'} ${best.lifts_open} of ${best.lifts_expected} lifts running`);
  return {
    headline: sv
      ? `De stora liftarna vid Åre by ${real ? 'står' : 'kan stå'} still`
      : `The big lifts by Åre village ${real ? 'are stopped' : 'may stop'}`,
    action: {
      visitor: elsewhere
        ? sv
          ? `Åk någon annanstans: ${elsewhere}`
          : `Ski somewhere else: ${elsewhere}`
        : sv
          ? 'Vänta med skidåkningen'
          : 'Wait with the skiing',
      resident: sv ? 'Räkna med mer folk i byn' : 'Expect more people in the village',
      business: sv
        ? 'Räkna med färre gäster i backen och fler i byn'
        : 'Expect fewer guests by the slopes and more in the village',
    }[role],
  };
}

export function advise(forecast, role, lang = 'en') {
  const sv = lang === 'sv';
  const and = sv ? ' och ' : ' and ';
  const peaks = peakHours(forecast).join(and);
  const level = forecast.hours.find(h => h.hour === forecast.peak.hour).level;
  const moreVeryBusy = forecast.hours.filter(h => h.level === 'high').length > peakHours(forecast).length;
  const quiet = forecast.quietest.hour;
  const lull = lullHour(forecast);
  const windows = busyWindows(forecast)
    .map(([a, b]) => (sv ? `${a} till ${b}` : `${a} to ${b}`))
    .join(and);
  const headline = {
    high: moreVeryBusy
      ? sv
        ? `Mest folk klockan ${peaks}`
        : `Busiest at ${peaks}`
      : sv
        ? `Väldigt mycket folk klockan ${peaks}`
        : `Very busy at ${peaks}`,
    medium: sv ? `Mycket folk klockan ${peaks}` : `Busy at ${peaks}`,
    low: sv ? 'Lugnt hela dagen' : 'Calm all day',
  }[level];
  const calm = level === 'low';
  const action = {
    visitor: calm
      ? sv
        ? 'Åk när det passar dig'
        : 'Go whenever it suits you'
      : lull
        ? sv
          ? `Kom klockan ${quiet}, eller vänta till ${lull}`
          : `Arrive at ${quiet}, or wait until ${lull}`
        : sv
          ? `Kom klockan ${quiet}`
          : `Arrive at ${quiet}`,
    resident: calm
      ? sv
        ? 'Gör dina ärenden när som helst'
        : 'Run your errands at any time'
      : sv
        ? `Gör ärenden klockan ${lull || quiet}, undvik ${windows}`
        : `Run errands at ${lull || quiet}, avoid ${windows}`,
    business: calm
      ? sv
        ? 'Vanlig bemanning räcker'
        : 'Normal staffing is enough'
      : sv
        ? `Ha full bemanning ${windows}`
        : `Have full staff from ${windows}`,
  }[role];
  return { headline, action };
}
