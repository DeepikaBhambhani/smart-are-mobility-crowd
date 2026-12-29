import React, { useEffect, useRef, useState } from 'react';
import { request } from '../api.js';

export default function SignIn({ t, onClose, onSignedIn }) {
  const dialog = useRef(null);
  const [register, setRegister] = useState(false);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(0);
  useEffect(() => { if (!dialog.current.open) dialog.current.showModal(); }, []);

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
    403: t('Registration is closed.', 'Registreringen är stängd.'),
    409: t('This login ID is taken.', 'Användarnamnet är upptaget.'),
    422: t('Use 3 to 40 letters, numbers, dots, underscores or hyphens. New passwords need at least 12 characters.', 'Använd 3 till 40 bokstäver, siffror, punkter, understreck eller bindestreck. Nya lösenord måste ha minst 12 tecken.'),
    429: t('Too many attempts. Try again in a few minutes.', 'För många försök. Försök igen om några minuter.'),
  };
  return (
    <dialog ref={dialog} onClose={onClose} aria-labelledby="signin-title">
      <div className="panel-head">
        <h2 id="signin-title">{register ? t('Create account', 'Skapa konto') : t('Sign in', 'Logga in')}</h2>
        <button type="button" className="quiet" onClick={() => dialog.current.close()}>{t('Close', 'Stäng')}</button>
      </div>
      <form onSubmit={submit}>
        <label className="field">{t('Login ID', 'Användarnamn')}
          <input autoFocus autoComplete="username" value={username} onChange={e => setUsername(e.target.value)} minLength={3} maxLength={40} required />
        </label>
        <label className="field">{t('Password', 'Lösenord')}
          <input type="password" autoComplete={register ? 'new-password' : 'current-password'} value={password} onChange={e => setPassword(e.target.value)} minLength={register ? 12 : 1} maxLength={128} required />
        </label>
        {error > 0 && <p className="notice" role="alert">{messages[error] || t('Sign in is unavailable. Is the backend running?', 'Inloggningen är otillgänglig. Är backend igång?')}</p>}
        <button className="primary" disabled={busy}>{register ? t('Create account', 'Skapa konto') : t('Sign in', 'Logga in')}</button>
      </form>
      <button type="button" className="link" onClick={() => { setRegister(!register); setError(0); }}>
        {register ? t('I already have an account', 'Jag har redan ett konto') : t('Create an account', 'Skapa ett konto')}
      </button>
    </dialog>
  );
}
