import { useState } from 'react';
import { request } from '../api.js';
import { reply } from '../assistant.js';

export default function Assistant({ t, lang, page, scenario, zone, zoneName, real, signedIn, onExpired }) {
  const [question, setQuestion] = useState('');
  const [answer, setAnswer] = useState('');
  const [busy, setBusy] = useState(false);

  async function ask(e) {
    e.preventDefault();
    const local = reply(question, { scenario, zone, zoneName, page, real, lang });
    if (!signedIn) {
      setAnswer(local);
      return;
    }
    setBusy(true);
    try {
      // Signed in users get the Berget model when it is switched on.
      const { mode, answer: text } = await request('/api/chat', {
        message: question,
        domain: page,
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
  const examples = {
    mobility: t('Are there enough seats?', 'Räcker platserna?'),
    crowd: t('How many staff do we need for lunch?', 'Hur mycket personal behövs till lunch?'),
  };
  return (
    <section className="panel">
      <h2>{t('Ask a question', 'Ställ en fråga')}</h2>
      <form onSubmit={ask}>
        <label className="field">
          {t(
            'Ask about the busiest hours, seats, lifts or lunch',
            'Fråga om tider, platser, liftar eller lunch',
          )}
          <textarea
            value={question}
            onChange={e => setQuestion(e.target.value)}
            maxLength={2000}
            required
            placeholder={examples[page]}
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
