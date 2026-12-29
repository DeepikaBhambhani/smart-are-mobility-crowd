// Shapes the sample scenario like the planned GET /api/forecast response, so the
// screen can switch to the real prediction engine without changes:
// { zone, date, hours: [{ hour, visitors, level }], peak, quietest, reasons, sources, confidence }
export function levelFor(visitors, capacity) {
  if (visitors >= capacity) return 'high';
  return visitors >= capacity * 0.75 ? 'medium' : 'low';
}

const REASONS = {
  weekday: ['Weekday', 'Vardag'],
  weekend: ['Weekend', 'Helg'],
  holiday: ['School holiday', 'Skollov'],
  snow: ['Fresh snow', 'Nysnö'],
  mild: ['Mild weather', 'Milt väder'],
};

export function sampleForecast(result, scenario, lang = 'en') {
  const word = key => REASONS[key][lang === 'sv' ? 1 : 0];
  const hours = result.hours.map(({ hour, visitors }) => ({
    hour, visitors, level: levelFor(visitors, result.capacity),
  }));
  const pick = better => {
    const { hour, visitors } = hours.reduce((a, b) => (better(b.visitors, a.visitors) ? b : a));
    return { hour, visitors };
  };
  const reasons = [word(scenario.day)];
  if (scenario.weather !== 'normal') reasons.push(word(scenario.weather));
  if (scenario.event > 0) {
    reasons.push(lang === 'sv' ? `Evenemang +${scenario.event} %` : `Event +${scenario.event}%`);
  }
  return {
    zone: result.zone,
    date: null,
    hours,
    peak: pick((b, a) => b > a),
    quietest: pick((b, a) => b < a),
    reasons,
    sources: [lang === 'sv' ? 'Exempeldata' : 'Sample data'],
    confidence: 'low',
  };
}
