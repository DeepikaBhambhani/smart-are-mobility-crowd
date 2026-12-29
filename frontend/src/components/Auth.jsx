import React, { useState } from 'react';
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
    401: t('Incorrect login ID or password.', 'Felaktigt användarnamn eller lösenord.'),
    403: t('Registration or this request is blocked. Contact your administrator.', 'Registrering eller begäran är blockerad. Kontakta administratören.'),
    409: t('This login ID is unavailable.', 'Användarnamnet är inte tillgängligt.'),
    422: t('Use 3 to 40 letters, numbers, dots, underscores or hyphens; new passwords must have at least 12 characters.', 'Använd 3 till 40 bokstäver, siffror, punkter, understreck eller bindestreck. Nya lösenord måste ha minst 12 tecken.'),
    429: t('Too many attempts. Try again in a few minutes.', 'För många försök. Försök igen om några minuter.'),
  };
  return (
    <div className="auth-page">
      <section className="auth-art">
        <span className="auth-brand"><span className="logo">Å</span> Smart Åre</span>
        <div className="auth-copy">
          <p className="eyebrow">ÅRE / SWEDEN</p>
          <h1>{t('A smarter, more connected Åre.', 'Ett smartare, mer sammanlänkat Åre.')}</h1>
          <p>{t('Your mobility and crowd planning workspace.', 'Din arbetsplats för mobilitet och besöksflöden.')}</p>
        </div>
        <div className="hero-art" aria-hidden="true"><div className="peak p1" /><div className="peak p2" /><div className="peak p3" /><div className="lake" /></div>
      </section>
      <main className="auth-main">
        <div className="auth-top">
          <button className="lang" onClick={onBack}>{t('Back to the app', 'Tillbaka till appen')}</button>
          <button className="lang" onClick={switchLang} aria-label="Change language">{lang === 'en' ? 'SV' : 'EN'}</button>
        </div>
        <div className="auth-form">
          <div className="auth-kicker"><span className="logo">Å</span> Smart Åre</div>
          <h1>{register ? t('Create your account', 'Skapa ditt konto') : t('Welcome back', 'Välkommen tillbaka')}</h1>
          <p className="intro">{register ? t('Choose a login ID and a unique password.', 'Välj ett användarnamn och ett unikt lösenord.') : t('Sign in to your Smart Åre workspace.', 'Logga in på din Smart Åre-arbetsplats.')}</p>
          <form onSubmit={submit}>
            <label className="field">{t('Login ID', 'Användarnamn')}
              <input autoComplete="username" value={username} onChange={e => setUsername(e.target.value)} minLength={3} maxLength={40} required placeholder="yourname" />
            </label>
            <label className="field">{t('Password', 'Lösenord')}
              <input type="password" autoComplete={register ? 'new-password' : 'current-password'} value={password} onChange={e => setPassword(e.target.value)} minLength={register ? 12 : 1} maxLength={128} required
                placeholder={register ? t('At least 12 characters', 'Minst 12 tecken') : t('Enter your password', 'Ange ditt lösenord')} />
            </label>
            {error > 0 && <div className="notice" role="alert">{messages[error] || t('Login service unavailable. Start the Smart Åre backend and use the same-origin application URL.', 'Inloggningstjänsten är otillgänglig. Starta Smart Åre-backend och använd samma webbursprung.')}</div>}
            <button className="primary auth-submit" disabled={busy}>{busy ? t('Please wait…', 'Vänta…') : register ? t('Create account', 'Skapa konto') : t('Sign in', 'Logga in')}</button>
          </form>
          <button className="auth-switch" onClick={() => { setRegister(!register); setPassword(''); setError(0); }}>
            {register ? t('Already have an account? Sign in', 'Har du redan ett konto? Logga in') : t('New here? Create an account', 'Ny här? Skapa ett konto')}
          </button>
          <p className="muted">{t('Independent demonstration. Do not reuse your personal passwords.', 'Oberoende demonstration. Återanvänd inte dina privata lösenord.')}</p>
        </div>
      </main>
    </div>
  );
}
