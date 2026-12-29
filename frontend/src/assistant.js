// Answers questions from the numbers on the page.
import { advise } from './advice.js';
import { toForecast } from './forecast.js';
import { venueText } from './venues.js';

const TOPICS = [
  ['seats', /seat|bus|shuttle|taxi|transport|plats|buss/i],
  ['lunch', /lunch|restaurant|restaurang|café|cafe|staff|personal|food|\bmat\b/i],
  ['lifts', /lift|wind|storm|vind|blås/i],
  ['busy', /busy|calm|quiet|crowd|peak|pack|when|time|lugn|folk|fullt|när|trängsel|kö/i],
];
const PAGE_TOPIC = { mobility: 'seats', crowd: 'busy' };

export function reply(question, { scenario, zone, zoneName, page, real = false, lang = 'en' }) {
  const s = (en, sv) => (lang === 'sv' ? sv : en);
  const topic = TOPICS.find(([, words]) => words.test(question))?.[0] ?? PAGE_TOPIC[page];
  if (topic === 'seats') {
    return zone.max_gap
      ? s(
          `${zoneName} is ${zone.max_gap} seats short in the busiest hour. ${zone.extra_needed} more departures an hour would fix that.`,
          `${zoneName} saknar ${zone.max_gap} platser under den mest belastade timmen. ${zone.extra_needed} avgångar till per timme löser det.`,
        )
      : s(`${zoneName} has enough seats all day.`, `${zoneName} har tillräckligt med platser hela dagen.`);
  }
  if (topic === 'lunch') {
    const changed = scenario.venues.filter(v => v.action !== 'steady' && v.action !== 'seasonal');
    if (!changed.length)
      return s(
        'All restaurants can plan for a normal day.',
        'Alla restauranger kan planera för en vanlig dag.',
      );
    return changed
      .map(v => {
        const { name, headline, lines } = venueText(v, lang);
        return `${name}: ${headline}. ${lines.join(' ')}`;
      })
      .join('\n');
  }
  if (topic === 'lifts') {
    const { lifts_open: open, lifts_expected: all } = scenario.all;
    const stopped = scenario.areas
      .flatMap(a => a.lifts)
      .filter(l => ['wind', 'other', 'technical'].includes(l.reason))
      .map(l => l.name);
    return (
      (real
        ? s(`${open} of ${all} lifts are running.`, `${open} av ${all} liftar är igång.`)
        : s(`${open} of ${all} lifts should run.`, `${open} av ${all} liftar väntas gå.`)) +
      (stopped.length
        ? real
          ? s(` Stopped: ${stopped.join(', ')}.`, ` Står still: ${stopped.join(', ')}.`)
          : s(` May stop: ${stopped.join(', ')}.`, ` Kan stå still: ${stopped.join(', ')}.`)
        : '')
    );
  }
  const { headline, action } = advise(toForecast(zone), 'visitor', lang);
  return `${zoneName}: ${headline}. ${action}.`;
}
