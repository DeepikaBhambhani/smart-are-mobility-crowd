import React, { useState } from 'react';
import { request } from '../api.js';

export default function Assistant({ t, lang, domain, signedIn, onExpired }) {
  const [question, setQuestion] = useState('');
  const [reply, setReply] = useState(null);
  const [busy, setBusy] = useState(false);
  const mobility = domain === 'mobility';

  async function ask(e) {
    e.preventDefault();
    if (!signedIn) {
      setReply({ mode: 'demo', answer: mobility
        ? t('Compare the example routes and adjust shuttle departures until the estimated seat gap decreases. These are fictional planning assumptions.', 'Jämför exempelresorna och justera pendelbussavgångar tills det uppskattade platsgapet minskar. Antagandena är fiktiva.')
        : t('Compare simulated hourly flows and explore lower-demand windows. The planning threshold is not a verified safety limit.', 'Jämför simulerade besöksflöden och undersök lugnare tidsfönster. Planeringsgränsen är inte en verifierad säkerhetsgräns.') });
      return;
    }
    setReply(null);
    setBusy(true);
    try {
      setReply(await request('/api/chat', { message: question, domain, language: lang }));
    } catch (err) {
      if (err.status === 401) onExpired();
      setReply({ mode: 'error', answer: t('Assistant unavailable. Check backend configuration.', 'Assistenten är otillgänglig. Kontrollera backendkonfigurationen.') });
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="panel">
      <h2>{t('Planning assistant', 'Planeringsassistent')}</h2>
      <form onSubmit={ask}>
        <label className="field">{t('Your question', 'Din fråga')}
          <textarea value={question} onChange={e => setQuestion(e.target.value)} maxLength={2000} required
            placeholder={mobility ? t('How can I explore seat capacity?', 'Hur kan jag undersöka platskapaciteten?') : t('How can I explore a peak period?', 'Hur kan jag undersöka en topperiod?')} />
        </label>
        <button className="primary" disabled={busy || !question.trim()}>{busy ? t('Working…', 'Arbetar…') : t('Ask assistant', 'Fråga assistenten')}</button>
      </form>
      {reply && <div className="result" role="status"><strong>{reply.mode.toUpperCase()}</strong><p>{reply.answer}</p></div>}
      <p className="muted">{t('Rule-based by default. Never enter personal data.', 'Regelbaserad som standard. Ange aldrig personuppgifter.')}</p>
    </section>
  );
}
