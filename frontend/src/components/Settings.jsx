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

function sourceText({ live, real, isToday, whatIf, forecast, forecastDay, t }) {
  if (whatIf !== null)
    return t('This is a what if, not a forecast.', 'Det här är ett exempel, inte en prognos.');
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
  const { t, lang, page, inputs, change, config, zoneId, setZoneId, reset, whatIf, setWhatIf } = props;
  return (
    <section className="panel">
      <div className="panel-head">
        <h2>{t('Choose a day', 'Välj en dag')}</h2>
        <button className="lang" onClick={reset}>
          {t('Reset', 'Återställ')}
        </button>
      </div>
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
          {page === 'mobility' && (
            <Range
              label={t('Extra shuttles per hour', 'Extra bussar per timme')}
              max={10}
              value={inputs.extra}
              onChange={v => change('extra', v)}
            />
          )}
        </div>
      </details>
    </section>
  );
}
