import { venueText } from '../venues.js';
import Select from './Select.jsx';
import Stats from './Stats.jsx';

const ESTIMATES = {
  village_uplift: [
    'How much village lunches grow when lifts stop',
    'Hur mycket luncherna i byn ökar när liftar står still',
  ],
  weekend_factor: ['Weekend compared with a weekday', 'Helg jämfört med vardag'],
  peak_week_factor: ['School holiday compared with a weekday', 'Skollov jämfört med vardag'],
  avg_spend_sek: ['Price of a lunch, SEK', 'Pris för en lunch, kr'],
  food_cost_share: ['Food cost as a share of the price', 'Råvarornas andel av priset'],
  perishable_share: ['Share of unsold food thrown away', 'Andel osåld mat som slängs'],
  covers_per_staff: ['Lunches per staff member', 'Luncher per anställd'],
  staff_shift_cost_sek: ['Cost of a lunch shift, SEK', 'Kostnad för ett lunchpass, kr'],
};

export function Guesses({ t, inputs, change, config }) {
  const setEstimate = (name, input) => {
    if (input.value !== '' && input.validity.valid)
      change('estimates', { ...inputs.estimates, [name]: input.value });
  };
  return (
    <details className="panel">
      <summary>{t('Change our guesses', 'Ändra våra gissningar')}</summary>
      <p className="muted">
        {t(
          'We guessed these numbers. Put in your own to see how the plan changes.',
          'De här siffrorna har vi gissat. Skriv in egna och se hur planen ändras.',
        )}
      </p>
      <div className="scenario-grid">
        {config.assumptions.map(a => (
          <label className="field" key={`${a.name}${a.name in inputs.estimates}`}>
            {t(...ESTIMATES[a.name])}
            <input
              type="number"
              min={a.min}
              max={a.max}
              step={a.step}
              defaultValue={inputs.estimates[a.name] ?? a.value}
              onChange={e => setEstimate(a.name, e.target)}
            />
          </label>
        ))}
      </div>
    </details>
  );
}

// The plan for one business. The municipality sees all of them in Municipality.jsx.
export default function Lunch({ t, fmt, lang, scenario, venueId, setVenueId }) {
  const venue = scenario.venues.find(v => v.venue_id === venueId);
  const { place, headline, lines } = venueText(venue, lang);
  return (
    <>
      <div className="section-heading">
        <h2>{t('Staff and stock for lunch', 'Personal och varor till lunch')}</h2>
        <p className="muted">
          {t(
            'The plan for one business. The five to choose from are examples.',
            'Planen för ett företag. De fem du kan välja mellan är exempel.',
          )}
        </p>
      </div>
      <div className="pick">
        <Select
          label={t('My business', 'Mitt företag')}
          value={venueId}
          onChange={setVenueId}
          options={scenario.venues.map(v => [v.venue_id, venueText(v, lang).name])}
        />
      </div>
      <Stats
        items={[
          [
            fmt(venue.predicted_covers),
            t(
              `Lunch guests, normally ${fmt(venue.normal_covers)}`,
              `Lunchgäster, normalt ${fmt(venue.normal_covers)}`,
            ),
          ],
          [
            fmt(venue.plan_staff),
            t(
              `Staff for lunch, normally ${venue.normal_staff}`,
              `Personal till lunch, normalt ${venue.normal_staff}`,
            ),
          ],
          [
            `${fmt(venue.value_sek)} kr`,
            t('Saved or earned by following the plan', 'Sparat eller tjänat om planen följs'),
          ],
        ]}
      />
      <section className="panel">
        <p className="muted">{place}</p>
        <h3>{headline}</h3>
        {lines.map(line => (
          <p key={line}>{line}</p>
        ))}
      </section>
    </>
  );
}
