import React from 'react';
import { ROLES, advise } from '../advice.js';
import { Choice, Select } from './Fields.jsx';
import Ridge from './Ridge.jsx';

export default function Answer({ t, fmt, lang, scenario, change, result, forecast, zones, role, setRole }) {
  const { headline, action } = advise(forecast, role, lang);
  const roles = { visitor: t('Visitor', 'Besökare'), resident: t('Resident', 'Boende'), business: t('Business', 'Företag') };
  return (
    <section className="answer">
      <div className="shell answer-grid">
        <div className="answer-text">
          <Choice label={t('I am a', 'Jag är')} options={ROLES.map(r => [r, roles[r]])} value={role} onChange={setRole} />
          <div aria-live="polite">
            <h1>{headline}</h1>
            <p className="action">{action}</p>
          </div>
          <div className="where">
            <Select label={t('Area', 'Område')} options={zones.map(z => [z.id, z[lang]])} value={scenario.zone} onChange={v => change('zone', v)} />
            <Select label={t('Day', 'Dag')} value={scenario.day} onChange={v => change('day', v)} options={[
              ['weekday', t('Weekday', 'Vardag')], ['weekend', t('Weekend', 'Helg')], ['holiday', t('School holiday', 'Skollov')],
            ]} />
          </div>
          <p className="basis">
            <span>{t('Based on', 'Bygger på')}: {forecast.reasons.join(', ')}</span>
            <strong>{t('Sample data, not a live forecast', 'Exempeldata, ingen riktig prognos')}</strong>
          </p>
        </div>
        <Ridge key={scenario.zone + scenario.day} t={t} fmt={fmt} forecast={forecast} limit={result.capacity} />
      </div>
    </section>
  );
}
