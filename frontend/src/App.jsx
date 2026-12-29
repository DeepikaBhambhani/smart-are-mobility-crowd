import React, { useEffect, useState } from 'react';
import data from '../../data/demo.json';
import { publicDemo, request } from './api.js';
import { defaults, plan } from './demo.js';
import { sampleForecast } from './forecast.js';
import Answer from './components/Answer.jsx';
import Assistant from './components/Assistant.jsx';
import Crowd from './components/Crowd.jsx';
import Mobility from './components/Mobility.jsx';
import SignIn from './components/SignIn.jsx';
import WhatIf from './components/WhatIf.jsx';

export default function App() {
  const [lang, setLang] = useState('en');
  const [user, setUser] = useState(null);
  const [signingIn, setSigningIn] = useState(false);
  const [notice, setNotice] = useState('');
  const [role, setRole] = useState('visitor');
  const [page, setPage] = useState('crowd');
  const [scenario, setScenario] = useState(defaults);
  const [server, setServer] = useState(null);
  const [status, setStatus] = useState('');

  const t = (en, sv) => (lang === 'sv' ? sv : en);
  const fmt = n => new Intl.NumberFormat(lang === 'sv' ? 'sv-SE' : 'en-GB').format(n);

  useEffect(() => { document.documentElement.lang = lang; }, [lang]);
  // Signing in is optional, so a missing session or backend is not an error here.
  useEffect(() => { if (!publicDemo) request('/api/auth/me').then(setUser).catch(() => {}); }, []);

  const key = JSON.stringify(scenario);
  const fromServer = server?.key === key;
  const result = fromServer ? server.result : plan(scenario);
  const forecast = sampleForecast(result, scenario, lang);

  const update = next => { setScenario(next); setServer(null); setStatus(''); };
  const change = (name, value) => update({ ...scenario, [name]: value });

  function expired() {
    setUser(null);
    setNotice(t('You were signed out. The app still works without an account.', 'Du har loggats ut. Appen fungerar även utan konto.'));
  }
  async function calculate() {
    setStatus('loading');
    try {
      setServer({ key, result: await request('/api/mobility-crowd/plan', scenario) });
      setStatus('');
    } catch (e) {
      if (e.status === 401) expired();
      setStatus('error');
    }
  }
  async function signOut() {
    try {
      await request('/api/auth/logout', {});
      setUser(null);
      setNotice('');
    } catch {
      setNotice(t('Could not sign out. Please try again.', 'Det gick inte att logga ut. Försök igen.'));
    }
  }

  const shared = { t, fmt, lang, scenario, change, result };
  const tabs = [
    ['crowd', t('Crowd planning', 'Besöksplanering')],
    ['mobility', t('Smart mobility', 'Smart mobilitet')],
  ];

  return (
    <>
      <header className="shell top">
        <span className="brand">Smart Åre</span>
        <div className="top-right">
          {user && <span className="account" title={user.username}>{user.username}</span>}
          {!publicDemo && (user
            ? <button className="quiet" onClick={signOut}>{t('Sign out', 'Logga ut')}</button>
            : <button className="quiet" onClick={() => { setNotice(''); setSigningIn(true); }}>{t('Sign in', 'Logga in')}</button>)}
          <button className="quiet" onClick={() => setLang(lang === 'en' ? 'sv' : 'en')}>{lang === 'en' ? 'Svenska' : 'English'}</button>
        </div>
      </header>
      {notice && <p className="shell notice" role="status">{notice}</p>}
      <main>
        <Answer {...shared} forecast={forecast} zones={data.zones} role={role} setRole={setRole} />
        <div className="shell below">
          <WhatIf {...shared} reset={() => update({ ...defaults, zone: scenario.zone, day: scenario.day })}
            signedIn={!!user} status={status} fromServer={fromServer} calculate={calculate} />
          <nav className="tabs" aria-label={t('Details', 'Detaljer')}>
            {tabs.map(([id, label]) => (
              <button key={id} aria-current={page === id ? 'page' : undefined} onClick={() => setPage(id)}>{label}</button>
            ))}
          </nav>
          {page === 'crowd' ? <Crowd {...shared} forecast={forecast} /> : <Mobility {...shared} />}
          <Assistant key={page + lang} t={t} lang={lang} domain={page} signedIn={!!user} onExpired={expired} />
          <footer>{t('Smart Åre, an independent hackathon prototype', 'Smart Åre, en oberoende hackathonprototyp')}</footer>
        </div>
      </main>
      {signingIn && <SignIn t={t} onClose={() => setSigningIn(false)} onSignedIn={u => { setUser(u); setSigningIn(false); }} />}
    </>
  );
}
