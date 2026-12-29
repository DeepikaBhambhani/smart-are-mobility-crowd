// Turns one area from the server into the numbers the "When to go" advice needs.
export function levelFor(visitors, capacity) {
  if (visitors >= capacity) return 'high';
  return visitors >= capacity * 0.75 ? 'medium' : 'low';
}

export function toForecast(zone) {
  const hours = zone.hours.map(({ hour, visitors }) => ({ hour, visitors, level: levelFor(visitors, zone.capacity) }));
  return {
    hours,
    peak: hours.reduce((a, b) => (b.visitors > a.visitors ? b : a)),
    quietest: hours.reduce((a, b) => (b.visitors < a.visitors ? b : a)),
  };
}
