import React from 'react';
import { ROLES, advise, liftAdvice } from '../advice.js';
import { toForecast } from '../forecast.js';

export default function Answer({ t, lang, inputs, scenario, zone, role, setRole }) {
  const stopped = zone.zone === 'slopes' && scenario.mobility.capacity_running < 0.5;
  const { headline, action } = stopped ? liftAdvice(scenario, role, lang) : advise(toForecast(zone), role, lang);
  const names = { visitor: t('Visitor', 'Besökare'), resident: t('Resident', 'Boende'), business: t('Business', 'Företag') };
  const { lifts_open: open, lifts_expected: expected } = scenario.all;
  const reasons = [
    { weekday: t('weekday', 'vardag'), weekend: t('weekend', 'helg'), holiday: t('school holiday', 'skollov') }[scenario.mobility.day],
    { snow: t('snow', 'snö'), mild: t('mild weather', 'milt väder') }[inputs.weather],
    inputs.event > 0 && t(`event +${inputs.event}%`, `evenemang +${inputs.event} %`),
    t(`${open} of ${expected} lifts running`, `${open} av ${expected} liftar igång`),
  ].filter(Boolean);
  return (
    <section className="panel answer">
      <div className="panel-head">
        <h3>{t('When to go', 'När passar det bäst?')}</h3>
        <div className="role-row" role="group" aria-label={t('I am a', 'Jag är')}>
          {ROLES.map(r => <button key={r} className="lang" aria-pressed={role === r} onClick={() => setRole(r)}>{names[r]}</button>)}
        </div>
      </div>
      <div aria-live="polite">
        <h2>{headline}</h2>
        <p className="intro">{action}</p>
      </div>
      <p className="muted">{t('Based on', 'Bygger på')}: {reasons.join(', ')}</p>
    </section>
  );
}
