import { useState } from 'react';
import Mountains from './Mountains.jsx';
import { request } from '../api.js';

export default function Auth({ t, lang, switchLang, onBack, onSignedIn }) {
  const [register, setRegister] = useState(false);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(0);

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError(0);
    try {
      onSignedIn(await request(`/api/auth/${register ? 'register' : 'login'}`, { username, password }));
    } catch (err) {
      setError(err.status || 500);
      setPassword('');
      setBusy(false);
    }
  }
  const messages = {
    401: t('Wrong username or password.', 'Felaktigt användarnamn eller lösenord.'),
    403: t('New accounts are turned off.', 'Det går inte att skapa nya konton.'),
    409: t('This username is taken.', 'Användarnamnet är upptaget.'),
    422: t(
      'Use 3 to 40 letters, numbers, dots, underscores or hyphens. New passwords must have at least 12 characters.',
      'Använd 3 till 40 bokstäver, siffror, punkter, understreck eller bindestreck. Nya lösenord måste ha minst 12 tecken.',
    ),
    429: t(
      'Too many attempts. Try again in a few minutes.',
      'För många försök. Försök igen om några minuter.',
    ),
  };
  return (
    <div className="auth-page">
      <section className="auth-art">
        <span className="auth-brand">
          <span className="logo">Å</span> Smart Åre
        </span>
        <div className="auth-copy">
          <p className="eyebrow">ÅRE / SWEDEN</p>
          <h1>{t('Know when Åre is busy', 'Se när det är mycket folk i Åre')}</h1>
          <p>{t('Travel, visitors and lunch in one place.', 'Resor, besökare och lunch på ett ställe.')}</p>
        </div>
        <Mountains />
      </section>
      <main className="auth-main">
        <div className="auth-top">
          <button className="lang" onClick={onBack}>
            {t('Back to the app', 'Tillbaka till appen')}
          </button>
          <button className="lang" onClick={switchLang} aria-label="Change language">
            {lang === 'en' ? 'SV' : 'EN'}
          </button>
        </div>
        <div className="auth-form">
          <div className="auth-kicker">
            <span className="logo">Å</span> Smart Åre
          </div>
          <h1>{register ? t('Create an account', 'Skapa ett konto') : t('Sign in', 'Logga in')}</h1>
          <p className="intro">
            {register
              ? t('Pick a username and a new password.', 'Välj ett användarnamn och ett nytt lösenord.')
              : t('You can use the whole app without an account.', 'Du kan använda hela appen utan konto.')}
          </p>
          <form onSubmit={submit}>
            <label className="field">
              {t('Username', 'Användarnamn')}
              <input
                autoComplete="username"
                value={username}
                onChange={e => setUsername(e.target.value)}
                minLength={3}
                maxLength={40}
                required
              />
            </label>
            <label className="field">
              {t('Password', 'Lösenord')}
              <input
                type="password"
                autoComplete={register ? 'new-password' : 'current-password'}
                value={password}
                onChange={e => setPassword(e.target.value)}
                minLength={register ? 12 : 1}
                maxLength={128}
                required
                placeholder={register ? t('At least 12 characters', 'Minst 12 tecken') : ''}
              />
            </label>
            {error > 0 && (
              <div className="notice" role="alert">
                {messages[error] ||
                  t('Cannot reach the server. Try again.', 'Servern svarar inte. Försök igen.')}
              </div>
            )}
            <button className="primary auth-submit" disabled={busy}>
              {busy
                ? t('Wait', 'Vänta')
                : register
                  ? t('Create account', 'Skapa konto')
                  : t('Sign in', 'Logga in')}
            </button>
          </form>
          <button
            className="auth-switch"
            onClick={() => {
              setRegister(!register);
              setPassword('');
              setError(0);
            }}
          >
            {register
              ? t('Already have an account? Sign in', 'Har du redan ett konto? Logga in')
              : t('New here? Create an account', 'Ny här? Skapa ett konto')}
          </button>
          <p className="muted">
            {t(
              'This is a demo. Do not use a password you use elsewhere.',
              'Det här är en demo. Använd inte ett lösenord du har på andra ställen.',
            )}
          </p>
        </div>
      </main>
    </div>
  );
}
