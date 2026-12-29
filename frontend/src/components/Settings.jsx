import React from 'react';
import Select from './Select.jsx';

function Range({ label, unit = '', max, step = 1, value, onChange }) {
  return (
    <label className="field">{label} <strong>{value}{unit}</strong>
      <input type="range" min="0" max={max} step={step} value={value} onChange={e => onChange(Number(e.target.value))} />
    </label>
  );
}

function liveText(live, t) {
  if (live.status === 'loading') return t('Loading', 'Hämtar');
  if (live.status === 'error') return t('SkiStar did not answer. Try again later.', 'SkiStar svarade inte. Försök igen senare.');
  const [day, time] = live.fetched_at.slice(0, 16).split('T');
  const { open_lifts: open, total_lifts: total } = live.summary;
  const gust = live.observed_gust_ms;
  return t(`${open} of ${total} lifts open on ${day} at ${time}.`, `${open} av ${total} liftar öppna ${day} klockan ${time}.`)
    + (gust == null ? '' : t(` Gusts at the summit: ${gust} m/s.`, ` Byvind på toppen: ${gust} m/s.`))
    + (live.wind_conflicts.length ? t(' More lifts are running than we would expect in that wind, so the wind is set to 0.', ' Fler liftar går än vi räknar med i den vinden, så vinden är satt till 0.') : '');
}

export default function Settings({ t, lang, page, inputs, change, config, zoneId, setZoneId, reset, live, loadLive }) {
  return (
    <section className="panel">
      <div className="panel-head">
        <h2>{t('Choose a day', 'Välj en dag')}</h2>
        <button className="lang" onClick={reset}>{t('Reset', 'Återställ')}</button>
      </div>
      <div className="quick-grid">
        <Select label={t('Area', 'Område')} value={zoneId} onChange={setZoneId} options={config.zones.map(z => [z.id, z[lang]])} />
        <label className="field">{t('Date', 'Datum')}
          <input type="date" value={inputs.date} min={config.season.start} max={config.season.end} required
            onChange={e => { if (e.target.validity.valid) change('date', e.target.value); }} />
        </label>
      </div>
      <div className="run-row">
        {[[0, t('Calm', 'Lugnt')], [20, t('Strong wind', 'Hård vind')], [30, t('Storm', 'Storm')]].map(([gust, label]) => (
          <button key={gust} className="lang" aria-pressed={inputs.gust === gust} onClick={() => change('gust', gust)}>{label}</button>
        ))}
        <button className="primary" onClick={loadLive} disabled={live?.status === 'loading'}>{t("Use today's lifts from SkiStar", 'Använd dagens liftar från SkiStar')}</button>
        {live && <span className="muted" role="status">{liveText(live, t)}</span>}
      </div>
      <details className="more">
        <summary>{t('More options', 'Fler val')}</summary>
        <div className="scenario-grid">
          <Select label={t('Weather', 'Väder')} value={inputs.weather} onChange={v => change('weather', v)} options={[
            ['normal', t('Normal', 'Normalt')], ['snow', t('Snow', 'Snö')], ['mild', t('Mild', 'Milt')],
          ]} />
          <Range label={t('Wind gusts at the summit', 'Byvind på toppen')} unit=" m/s" max={35} value={inputs.gust} onChange={v => change('gust', v)} />
          <Range label={t('Extra visitors from an event', 'Fler besökare vid evenemang')} unit={t('%', ' %')} max={100} step={10} value={inputs.event} onChange={v => change('event', v)} />
          {page === 'mobility' && <Range label={t('Extra shuttles per hour', 'Extra bussar per timme')} max={10} value={inputs.extra} onChange={v => change('extra', v)} />}
        </div>
      </details>
    </section>
  );
}
