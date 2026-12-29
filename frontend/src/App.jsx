import React, { useEffect, useState } from 'react';
import data from '../../data/demo.json';
import { publicDemo, request } from './api.js';
import { defaults, plan } from './demo.js';
import { sampleForecast } from './forecast.js';
import Answer from './components/Answer.jsx';
import Assistant from './components/Assistant.jsx';
import Auth from './components/Auth.jsx';
import HourlyFlow from './components/HourlyFlow.jsx';
import Insights from './components/Insights.jsx';
import Scenario from './components/Scenario.jsx';

export default function App() {
  const [lang, setLang] = useState('en');
  const [user, setUser] = useState(null);
  const [signingIn, setSigningIn] = useState(false);
  const [notice, setNotice] = useState('');
  const [role, setRole] = useState('visitor');
  const [page, setPage] = useState('mobility');
  const [scenario, setScenario] = useState(defaults);
  const [server, setServer] = useState(null);
  const [status, setStatus] = useState('');

  const t = (en, sv) => (lang === 'sv' ? sv : en);
  const fmt = n => new Intl.NumberFormat(lang === 'sv' ? 'sv-SE' : 'en-SE').format(n);
  const switchLang = () => setLang(lang === 'en' ? 'sv' : 'en');

  useEffect(() => { document.documentElement.lang = lang; }, [lang]);
  // Signing in is optional, so a missing session or backend is not an error here.
  useEffect(() => { if (!publicDemo) request('/api/auth/me').then(setUser).catch(() => {}); }, []);

  const key = JSON.stringify(scenario);
  const fromServer = server?.key === key;
  const result = fromServer ? server.result : plan(scenario);
  const zone = data.zones.find(z => z.id === scenario.zone);
  const mobility = page === 'mobility';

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
      setStatus('done');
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

  if (signingIn) {
    return <Auth t={t} lang={lang} switchLang={switchLang} onBack={() => setSigningIn(false)}
      onSignedIn={u => { setUser(u); setNotice(''); setSigningIn(false); }} />;
  }

  const metrics = mobility ? [
    [fmt(result.peak.demand), t('Peak seat demand / h', 'Platsbehov vid topp / h')],
    [fmt(result.peak.seats), t('Available seats / h', 'Tillgängliga platser / h')],
    [fmt(result.max_gap), t('Largest seat gap / h', 'Största platsgap / h')],
  ] : [
    [fmt(result.peak.visitors), t('Peak visitors / h', 'Besökare vid topp / h')],
    [result.peak.hour, t('Peak time', 'Topptid')],
    [result.crowd_hours, t('Hours at/above threshold', 'Timmar vid/över gräns')],
  ];
  const shared = { t, fmt, lang, mobility, scenario, change, result };

  return (
    <>
      <header><div className="shell top">
        <div className="brand"><span className="logo">Å</span><span>Smart Åre<small>{t('Mobility & crowd planning', 'Mobilitet & besöksplanering')}</small></span></div>
        <div className="top-right">
          {user && <span className="account-name" title={user.username}>{user.username}</span>}
          {!publicDemo && (user
            ? <button className="lang" onClick={signOut}>{t('Sign out', 'Logga ut')}</button>
            : <button className="lang" onClick={() => setSigningIn(true)}>{t('Sign in', 'Logga in')}</button>)}
          <span className="demo-tag"><i />{t('Simulation', 'Simulering')}</span>
          <button className="lang" onClick={switchLang} aria-label="Change language">{lang === 'en' ? 'SV' : 'EN'}</button>
        </div>
      </div></header>
      <div className="shell layout">
        <aside>
          <div className="side-label">{t('PLANNING WORKSPACE', 'PLANERINGSYTA')}</div>
          <nav aria-label={t('Modules', 'Moduler')}>
            <button className={mobility ? 'active' : ''} onClick={() => setPage('mobility')}><span>↔</span>{t('Smart Mobility', 'Smart mobilitet')}</button>
            <button className={mobility ? '' : 'active'} onClick={() => setPage('crowd')}><span>◉</span>{t('Crowd Planning', 'Besöksplanering')}</button>
          </nav>
          <div className="side-note">{t('Independent demonstration. Fictional data only; no live information or operational safety guidance.', 'Oberoende demonstration. Endast fiktiva data; inga liveuppgifter eller operativa säkerhetsråd.')}</div>
        </aside>
        <main>
          <div className="module-heading">
            <p className="eyebrow">{zone[lang]} · {t('SCENARIO MODEL', 'SCENARIOMODELL')}</p>
            <h1>{mobility ? t('Smart Mobility', 'Smart mobilitet') : t('Crowd Planning', 'Besöksplanering')}</h1>
            <p className="intro">{mobility
              ? t('Explore the relationship between travel demand and available transport capacity.', 'Undersök sambandet mellan reseefterfrågan och tillgänglig transportkapacitet.')
              : t('Explore hourly visitor flows and identify periods of higher simulated demand.', 'Undersök besöksflöden per timme och hitta perioder med högre simulerad efterfrågan.')}</p>
          </div>
          {notice && <div className="notice" role="status">{notice}</div>}
          <div className="notice">{t('Synthetic scenario, not live sensor, traffic, timetable or crowd-safety data.', 'Syntetiskt scenario, inte liveuppgifter från sensorer, trafik, tidtabeller eller säkerhetsdata.')}</div>
          <Answer t={t} lang={lang} forecast={sampleForecast(result, scenario, lang)} role={role} setRole={setRole} />
          <Scenario {...shared} zones={data.zones} reset={() => update(defaults)} signedIn={!!user}
            status={status} fromServer={fromServer} calculate={calculate} />
          <div className="stats">{metrics.map(([value, label]) => <div key={label}><strong>{value}</strong>{label}</div>)}</div>
          <HourlyFlow {...shared} />
          <Insights {...shared} />
          <Assistant key={page} t={t} lang={lang} domain={page} signedIn={!!user} onExpired={expired} />
          <footer>Smart Åre · Mobility & Crowd v1.0 · {t('Independent prototype', 'Oberoende prototyp')}</footer>
        </main>
      </div>
    </>
  );
}
