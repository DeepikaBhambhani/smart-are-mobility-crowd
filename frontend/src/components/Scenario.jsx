import React from 'react';
import { publicDemo } from '../api.js';
import Select from './Select.jsx';

function Range({ label, unit = '', max, step = 1, value, onChange }) {
  return (
    <label className="field">{label} <strong>{value}{unit}</strong>
      <input type="range" min="0" max={max} step={step} value={value} onChange={e => onChange(Number(e.target.value))} />
    </label>
  );
}

export default function Scenario({ t, lang, mobility, scenario, change, zones, reset, signedIn, status, fromServer, calculate }) {
  return (
    <section className="panel">
      <div className="panel-head">
        <h2>{t('Scenario settings', 'Scenarioinställningar')}</h2>
        <button className="lang" onClick={reset}>{t('Reset', 'Återställ')}</button>
      </div>
      <div className="scenario-grid">
        <Select label={t('Area', 'Område')} value={scenario.zone} onChange={v => change('zone', v)} options={zones.map(z => [z.id, z[lang]])} />
        <Select label={t('Day type', 'Dagtyp')} value={scenario.day} onChange={v => change('day', v)} options={[
          ['weekday', t('Weekday', 'Vardag')], ['weekend', t('Weekend', 'Helg')], ['holiday', t('Holiday', 'Lov')],
        ]} />
        <Select label={t('Weather assumption', 'Väderantagande')} value={scenario.weather} onChange={v => change('weather', v)} options={[
          ['normal', t('Normal', 'Normalt')], ['snow', t('Snow', 'Snö')], ['mild', t('Mild', 'Milt')],
        ]} />
        <Range label={t('Event demand uplift', 'Evenemangstillägg')} unit="%" max={100} step={10} value={scenario.event} onChange={v => change('event', v)} />
        {mobility && <Range label={t('Extra shuttle departures / h', 'Extra pendelbussavgångar / h')} max={10} value={scenario.extra} onChange={v => change('extra', v)} />}
      </div>
      {!publicDemo && signedIn && (
        <div className="run-row">
          <button className="primary" onClick={calculate} disabled={status === 'loading'}>
            {status === 'loading' ? t('Calculating…', 'Beräknar…') : t('Calculate on server', 'Beräkna på servern')}
          </button>
          <span className="muted" role="status">
            {status === 'error' ? t('Server unavailable; showing local scenario.', 'Servern är otillgänglig; visar lokalt scenario.')
              : fromServer ? t('Server calculation displayed', 'Serverberäkning visas')
                : t('Local interactive preview', 'Lokal interaktiv förhandsvisning')}
          </span>
        </div>
      )}
    </section>
  );
}
