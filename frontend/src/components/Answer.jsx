import React from 'react';
import { ROLES, advise } from '../advice.js';

export default function Answer({ t, lang, forecast, role, setRole }) {
  const { headline, action } = advise(forecast, role, lang);
  const names = { visitor: t('Visitor', 'Besökare'), resident: t('Resident', 'Boende'), business: t('Business', 'Företag') };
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
      <p className="muted">{t('Based on', 'Bygger på')}: {forecast.reasons.join(', ')}</p>
    </section>
  );
}
