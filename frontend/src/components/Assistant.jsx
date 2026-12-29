import React, { useState } from 'react';
import { request } from '../api.js';

export default function Assistant({ t, lang, domain, signedIn, onExpired }) {
  const [question, setQuestion] = useState('');
  const [answer, setAnswer] = useState('');
  const [busy, setBusy] = useState(false);
  const mobility = domain === 'mobility';

  async function ask(e) {
    e.preventDefault();
    if (!signedIn) {
      setAnswer(mobility
        ? t('Compare the journeys and add shuttle departures until the shortage is gone.', 'Jämför resorna och lägg till pendelbussar tills platsbristen är borta.')
        : t('Compare the hours above and pick one marked Calm.', 'Jämför timmarna ovan och välj en som är markerad Lugnt.'));
      return;
    }
    setBusy(true);
    setAnswer('');
    try {
      setAnswer((await request('/api/chat', { message: question, domain, language: lang })).answer);
    } catch (err) {
      if (err.status === 401) onExpired();
      setAnswer(t('The assistant is unavailable right now.', 'Assistenten är inte tillgänglig just nu.'));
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
            placeholder={mobility ? t('Are there enough seats?', 'Räcker platserna?') : t('When is it calm?', 'När är det lugnt?')} />
        </label>
        <button className="secondary" disabled={busy || !question.trim()}>{busy ? t('Working', 'Arbetar') : t('Ask', 'Fråga')}</button>
      </form>
      {answer && <p className="finding" role="status">{answer}</p>}
      <p className="muted">{t('Gives fixed planning tips for now. Do not enter personal data.', 'Ger fasta planeringstips än så länge. Ange inga personuppgifter.')}</p>
    </section>
  );
}
