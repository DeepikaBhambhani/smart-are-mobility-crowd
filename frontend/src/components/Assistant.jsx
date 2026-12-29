import { useState } from 'react';
import { request } from '../api.js';
import { domainOf, reply } from '../assistant.js';

export default function Assistant({ t, lang, scenario, zone, zoneName, real, signedIn, onExpired }) {
  const [question, setQuestion] = useState('');
  const [answer, setAnswer] = useState('');
  const [busy, setBusy] = useState(false);

  async function ask(e) {
    e.preventDefault();
    const local = reply(question, { scenario, zone, zoneName, real, lang });
    if (!signedIn) {
      setAnswer(local);
      return;
    }
    setBusy(true);
    try {
      // Signed in users get the Berget model when it is switched on.
      const { mode, answer: text } = await request('/api/chat', {
        message: question,
        domain: domainOf(question),
        language: lang,
      });
      setAnswer(mode === 'berget' ? text : local);
    } catch (err) {
      if (err.status === 401) onExpired();
      setAnswer(local);
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="panel">
      <h2>{t('Ask a question', 'Ställ en fråga')}</h2>
      <form onSubmit={ask}>
        <label className="field">
          {t(
            'Ask about the busiest hours, parking, lifts or lunch',
            'Fråga om tider, parkering, liftar eller lunch',
          )}
          <textarea
            value={question}
            onChange={e => setQuestion(e.target.value)}
            maxLength={2000}
            required
            placeholder={t('How many staff do we need for lunch?', 'Hur mycket personal behövs till lunch?')}
          />
        </label>
        <button className="primary" disabled={busy || !question.trim()}>
          {t('Ask', 'Fråga')}
        </button>
      </form>
      {answer && (
        <div className="result" role="status">
          {answer}
        </div>
      )}
    </section>
  );
}
