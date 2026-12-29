import { VENUE_ZONE, venueText } from '../venues.js';
import Select from './Select.jsx';

function Range({ label, unit = '', max, step = 1, value, onChange }) {
  return (
    <label className="field">
      {label}{' '}
      <strong>
        {value}
        {unit}
      </strong>
      <input
        type="range"
        min="0"
        max={max}
        step={step}
        value={value}
        onChange={e => onChange(Number(e.target.value))}
      />
    </label>
  );
}

function sourceText({ live, real, isToday, trying, forecast, forecastDay, t }) {
  if (trying) return t('This is a what if, not a forecast.', 'Det här är ett exempel, inte en prognos.');
  if (real) {
    const [, time] = live.fetched_at.slice(0, 16).split('T');
    const gust = live.observed_gust_ms;
    return (
      (live.saved
        ? t(
            'SkiStar did not answer, so this is the last status we saved. ',
            'SkiStar svarade inte, så det här är den senaste statusen vi sparat. ',
          )
        : '') +
      t(`Lift status from SkiStar at ${time}.`, `Liftstatus från SkiStar klockan ${time}.`) +
      (gust == null ? '' : t(` Gusts at the summit: ${gust} m/s.`, ` Byvind på toppen: ${gust} m/s.`))
    );
  }
  const start = !isToday
    ? ''
    : live
      ? t(
          'SkiStar did not answer, so the lifts are our estimate. ',
          'SkiStar svarade inte, så liftarna är vår uppskattning. ',
        )
      : t('Loading lift status from SkiStar. ', 'Hämtar liftstatus från SkiStar. ');
  if (!forecast) return start;
  if (!forecast.days.length)
    return (
      start +
      t(
        'SMHI did not answer, so the wind is set to calm.',
        'SMHI svarade inte, så vinden är satt till lugnt.',
      )
    );
  if (!forecastDay)
    return (
      start +
      t(
        'SMHI has no forecast for this date, so the wind is set to calm.',
        'SMHI har ingen prognos för det här datumet, så vinden är satt till lugnt.',
      )
    );
  const { gust_ms: gust, summit_gust_ms: summit, low_c: low, high_c: high } = forecastDay;
  const degrees = low === high ? `${low} °C` : t(`${low} to ${high} °C`, `${low} till ${high} °C`);
  return (
    start +
    t(
      `SMHI expects gusts up to ${gust} m/s and ${degrees} while the lifts run. It blows harder at the summit, so we count with ${summit} m/s there.`,
      `SMHI väntar byvind upp till ${gust} m/s och ${degrees} när liftarna går. Det blåser mer på toppen, så vi räknar med ${summit} m/s där.`,
    )
  );
}

export default function Settings(props) {
  const { t, lang, inputs, change, config, zoneId, setZoneId, reset, whatIf, setWhatIf } = props;
  const { role, scenario, venueId, setVenueId, stops, toggleStop } = props;
  const lifts = scenario.areas.flatMap(a => a.lifts.map(l => ({ ...l, area: a.name })));
  // Only lifts that would run can be stopped.
  const running = scenario.areas
    .map(a => [a.name, a.lifts.filter(l => l.status === 'open')])
    .filter(([, list]) => list.length);
  const label = l => `${l.code} ${l.name.replace(`${l.code} `, '')}`;
  return (
    <section className="panel">
      <div className="panel-head">
        <h2>{t('Choose area and day', 'Välj område och dag')}</h2>
        <button className="lang" onClick={reset}>
          {t('Reset', 'Återställ')}
        </button>
      </div>
      {role === 'business' && (
        <>
          <Select
            label={t('My business', 'Mitt företag')}
            value={venueId}
            onChange={setVenueId}
            options={scenario.venues.map(v => [v.venue_id, venueText(v, lang).name])}
          />
          <p className="muted">
            {VENUE_ZONE[venueId]
              ? t(
                  'The area follows your business. You can still look at another one.',
                  'Området följer ditt företag. Du kan ändå titta på ett annat.',
                )
              : t(
                  'We have no crowd forecast for Björnen or Duved yet. Choose the area you want to follow.',
                  'Vi har ingen besöksprognos för Björnen eller Duved än. Välj det område du vill följa.',
                )}
          </p>
        </>
      )}
      <div className="quick-grid">
        <Select
          label={t('Area', 'Område')}
          value={zoneId}
          onChange={setZoneId}
          options={config.zones.map(z => [z.id, z[lang]])}
        />
        <label className="field">
          {t('Date', 'Datum')}
          <input
            type="date"
            value={inputs.date}
            min={config.season.start}
            max={config.season.end}
            required
            onChange={e => {
              if (e.target.validity.valid) change('date', e.target.value);
            }}
          />
        </label>
      </div>
      <p className="muted" role="status">
        {sourceText(props)}
      </p>
      <div className="run-row">
        <strong>{t('What if', 'Tänk om')}</strong>
        {[
          [20, t('Strong wind', 'Hård vind')],
          [30, t('Storm', 'Storm')],
        ].map(([gust, label]) => (
          <button
            key={gust}
            className="lang"
            aria-pressed={whatIf === gust}
            onClick={() => setWhatIf(whatIf === gust ? null : gust)}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="stop-lift">
        <label className="field">
          {t('What if a lift stops', 'Tänk om en lift står still')}
          <select value="" onChange={e => e.target.value && toggleStop(e.target.value)}>
            <option value="">{t('Choose a lift to stop', 'Välj en lift att stoppa')}</option>
            {running.map(([area, list]) => (
              <optgroup key={area} label={area}>
                {list.map(l => (
                  <option key={l.lift_id} value={l.lift_id}>
                    {label(l)}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </label>
        {stops.length > 0 && (
          <div className="run-row">
            {lifts
              .filter(l => stops.includes(l.lift_id))
              .map(l => (
                <button
                  key={l.lift_id}
                  className="lang"
                  aria-pressed="true"
                  aria-label={t(`Start ${label(l)} again`, `Starta ${label(l)} igen`)}
                  onClick={() => toggleStop(l.lift_id)}
                >
                  {label(l)} ✕
                </button>
              ))}
          </div>
        )}
      </div>
      <details className="more">
        <summary>{t('More options', 'Fler val')}</summary>
        <div className="scenario-grid">
          <Select
            label={t('Weather', 'Väder')}
            value={inputs.weather}
            onChange={v => change('weather', v)}
            options={[
              ['normal', t('Normal', 'Normalt')],
              ['snow', t('Snow', 'Snö')],
              ['mild', t('Mild', 'Milt')],
            ]}
          />
          <Range
            label={t('Extra visitors from an event', 'Fler besökare vid evenemang')}
            unit={t('%', ' %')}
            max={100}
            step={10}
            value={inputs.event}
            onChange={v => change('event', v)}
          />
        </div>
      </details>
    </section>
  );
}
