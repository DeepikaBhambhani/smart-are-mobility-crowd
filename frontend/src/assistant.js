// Answers questions from the numbers on the page.
import { advise } from './advice.js';
import { toForecast } from './forecast.js';
import { hasTimetable, parkingAdvice } from './parking.js';
import { venueText } from './venues.js';

const TOPICS = [
  ['parking', /park|\bcar\b|\bbil|bus|drive|road|väg|\bkör/i],
  ['lunch', /lunch|restaurant|restaurang|café|cafe|staff|personal|food|\bmat\b/i],
  ['lifts', /lift|wind|storm|vind|blås/i],
  ['busy', /busy|calm|quiet|crowd|peak|pack|when|time|lugn|folk|fullt|när|trängsel|kö/i],
];
// The topic names the server uses for the Berget model.
const DOMAINS = { parking: 'mobility', lunch: 'lunch', lifts: 'crowd', busy: 'crowd' };

const topicOf = question => TOPICS.find(([, words]) => words.test(question))?.[0] ?? 'busy';
export const domainOf = question => DOMAINS[topicOf(question)];

export function reply(question, { scenario, zone, zoneName, real = false, lang = 'en' }) {
  const s = (en, sv) => (lang === 'sv' ? sv : en);
  const topic = topicOf(question);
  if (topic === 'parking') {
    const { headline, action } = parkingAdvice(scenario, 'visitor', lang);
    const last = hasTimetable(scenario.date)
      ? s(
          ' The last evening bus to Duved leaves Åre Resecentrum at 21:18.',
          ' Sista kvällsbussen till Duved går från Åre Resecentrum 21:18.',
        )
      : '';
    return `${headline}. ${action}.${last}`;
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
