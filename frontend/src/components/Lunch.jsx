import { venueText } from '../venues.js';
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

export default function Lunch({ t, fmt, lang, scenario }) {
  const { totals, venues } = scenario;
  return (
    <>
      <div className="section-heading">
        <h2>{t('Staff and stock for lunch', 'Personal och varor till lunch')}</h2>
        <p className="muted">
          {t(
            'The whole day for five example restaurants, whichever area you choose.',
            'Hela dagen för fem exempelrestauranger, oavsett vilket område du väljer.',
          )}
        </p>
      </div>
      <Stats
        items={[
          [
            fmt(totals.predicted_covers),
            t(
              `Lunch guests, normally ${fmt(totals.normal_covers)}`,
              `Lunchgäster, normalt ${fmt(totals.normal_covers)}`,
            ),
          ],
          [
            fmt(totals.elsewhere_covers),
            t('Guests who need another place for lunch', 'Gäster som behöver äta någon annanstans'),
          ],
          [
            `${fmt(totals.value_sek)} kr`,
            t('Saved or earned by following the plan', 'Sparat eller tjänat om planen följs'),
          ],
        ]}
      />
      <div className="cards venues">
        {venues.map(v => {
          const { name, place, headline, lines } = venueText(v, lang);
          const percent = Math.round(v.change_pct);
          return (
            <section className="panel" key={v.venue_id}>
              <h3>{name}</h3>
              <p className="muted">{place}</p>
              <p className="venue-number">
                <strong>{fmt(v.predicted_covers)}</strong>{' '}
                {t(`guests, normally ${fmt(v.normal_covers)}`, `gäster, normalt ${fmt(v.normal_covers)}`)}{' '}
                {percent !== 0 && (
                  <span className={`risk ${percent < 0 ? 'high' : 'ok'}`}>
                    {percent > 0 ? '+' : '−'}
                    {Math.abs(percent)}
                    {t('%', ' %')}
                  </span>
                )}
              </p>
              <p>
                <b>{headline}</b>
              </p>
              {lines.map(line => (
                <p key={line}>{line}</p>
              ))}
            </section>
          );
        })}
      </div>
    </>
  );
}
