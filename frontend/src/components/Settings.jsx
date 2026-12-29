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
  return (live.saved ? t('SkiStar did not answer, so this is the last status we saved. ', 'SkiStar svarade inte, så det här är den senaste statusen vi sparat. ') : '')
    + t(`${open} of ${total} lifts open on ${day} at ${time}.`, `${open} av ${total} liftar öppna ${day} klockan ${time}.`)
    + (gust == null ? '' : t(` Gusts at the summit: ${gust} m/s.`, ` Byvind på toppen: ${gust} m/s.`))
    + (live.wind_conflicts.length ? t(' More lifts are running than we would expect in that wind, so the wind is set to 0.', ' Fler liftar går än vi räknar med i den vinden, så vinden är satt till 0.') : '');
}

function windText(forecast, day, t) {
  if (!forecast.days.length) return t('SMHI did not answer, so the wind is set to calm.', 'SMHI svarade inte, så vinden är satt till lugnt.');
  if (!day) return t('SMHI has no forecast for this date, so the wind is set to calm.', 'SMHI har ingen prognos för det här datumet, så vinden är satt till lugnt.');
  const { gust_ms: gust, summit_gust_ms: summit, low_c: low, high_c: high } = day;
  const degrees = low === high ? `${low} °C` : t(`${low} to ${high} °C`, `${low} till ${high} °C`);
  return t(
    `SMHI expects gusts up to ${gust} m/s and ${degrees} while the lifts run. It blows harder at the summit, so we count with ${summit} m/s there.`,
    `SMHI väntar byvind upp till ${gust} m/s och ${degrees} när liftarna går. Det blåser mer på toppen, så vi räknar med ${summit} m/s där.`);
}

export default function Settings({ t, lang, page, inputs, change, config, zoneId, setZoneId, reset, live, loadLive, forecastDay, followForecast, forecast, returnToForecast }) {
  const smhi = followForecast && !!forecastDay;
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
        <button className="lang" aria-pressed={smhi} disabled={!forecastDay} onClick={returnToForecast}>{t('SMHI forecast', 'SMHI:s prognos')}</button>
        {[[0, t('Calm', 'Lugnt')], [20, t('Strong wind', 'Hård vind')], [30, t('Storm', 'Storm')]].map(([gust, label]) => (
          <button key={gust} className="lang" aria-pressed={!smhi && inputs.gust === gust} onClick={() => change('gust', gust)}>{label}</button>
        ))}
        <button className="primary" onClick={loadLive} disabled={live?.status === 'loading'}>{t("Use today's lifts from SkiStar", 'Använd dagens liftar från SkiStar')}</button>
        {followForecast && forecast && !live && <span className="muted" role="status">{windText(forecast, forecastDay, t)}</span>}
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
