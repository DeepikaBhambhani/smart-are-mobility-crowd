// How busy each hour is, where 100 is the busiest hour of a normal weekend day.
// The steps between calm, busy and very busy are our own guess.
export function levelFor(index) {
  if (index >= 120) return 'high';
  return index >= 90 ? 'medium' : 'low';
}

export const LEVELS = {
  low: ['Calm', 'Lugnt'],
  medium: ['Busy', 'Mycket folk'],
  high: ['Very busy', 'Väldigt mycket folk'],
};

export function toForecast(zone) {
  const hours = zone.hours.map(({ hour, index }) => ({ hour, index, level: levelFor(index) }));
  return {
    hours,
    peak: hours.reduce((a, b) => (b.index > a.index ? b : a)),
    quietest: hours.reduce((a, b) => (b.index < a.index ? b : a)),
  };
}

export function comparison(forecast, lang = 'en') {
  const sv = lang === 'sv';
  const { index, level } = forecast.peak;
  const name = LEVELS[level][sv ? 1 : 0];
  const diff = Math.abs(index - 100);
  if (diff < 5)
    return sv ? `${name}, ungefär som en vanlig helg` : `${name}, about the same as a normal weekend day`;
  if (sv) return `${name}, ungefär ${diff} % ${index > 100 ? 'fler' : 'färre'} än en vanlig helg`;
  return `${name}, about ${diff}% ${index > 100 ? 'more' : 'fewer'} people than on a normal weekend day`;
}
