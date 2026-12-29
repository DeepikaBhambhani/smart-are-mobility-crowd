import React, { useEffect, useState } from 'react';
import { request } from './api.js';
import Answer from './components/Answer.jsx';
import Assistant from './components/Assistant.jsx';
import Auth from './components/Auth.jsx';
import HourlyFlow from './components/HourlyFlow.jsx';
import Journeys from './components/Journeys.jsx';
import Lifts from './components/Lifts.jsx';
import Lunch from './components/Lunch.jsx';
import Settings from './components/Settings.jsx';

const START = { gust: 0, closed: [], weather: 'normal', event: 0, extra: 0, priority: 'time', estimates: {} };

export default function App() {
  const [lang, setLang] = useState('en');
  const [user, setUser] = useState(null);
  const [signingIn, setSigningIn] = useState(false);
  const [notice, setNotice] = useState('');
  const [role, setRole] = useState('visitor');
  const [page, setPage] = useState('mobility');
  const [zoneId, setZoneId] = useState('station');
  const [config, setConfig] = useState(null);
  const [inputs, setInputs] = useState(START);
  const [scenario, setScenario] = useState(null);
  const [failed, setFailed] = useState(false);
  const [live, setLive] = useState(null);

  const t = (en, sv) => (lang === 'sv' ? sv : en);
  const locale = lang === 'sv' ? 'sv-SE' : 'en-GB';
  const fmt = n => new Intl.NumberFormat(locale).format(n);
  const switchLang = () => setLang(lang === 'en' ? 'sv' : 'en');

  useEffect(() => { document.documentElement.lang = lang; }, [lang]);
  // Nobody has to sign in, so a missing session is not an error.
  useEffect(() => { request('/api/auth/me').then(setUser).catch(() => {}); }, []);
  useEffect(() => {
    request('/api/config').then(c => {
      setConfig(c);
      setInputs(i => ({ ...i, date: c.default_date }));
    }).catch(() => setFailed(true));
  }, []);

  useEffect(() => {
    if (!inputs.date) return undefined;
    let current = true;
    // A short wait keeps a slider drag from sending a request per step.
    const timer = setTimeout(() => {
      const { closed, estimates, ...rest } = inputs;
      request(`/api/scenario?${new URLSearchParams({ ...rest, closed: closed.join(','), ...estimates })}`)
        .then(s => { if (current) { setScenario(s); setFailed(false); } })
        .catch(() => { if (current) setFailed(true); });
    }, 60);
    return () => { current = false; clearTimeout(timer); };
  }, [inputs]);

  const change = (name, value) => {
    if (['date', 'gust', 'closed'].includes(name)) setLive(null);
    setInputs(i => ({ ...i, [name]: value }));
  };
  const reset = () => { setLive(null); setInputs({ ...START, date: config.default_date }); };

  async function loadLive() {
    setLive({ status: 'loading' });
    try {
      const today = await request('/api/live?refresh=true');
      setInputs(i => ({ ...i, date: today.date, gust: today.gust_ms, closed: today.closed }));
      setLive({ status: 'done', ...today });
    } catch {
      setLive({ status: 'error' });
    }
  }
  async function signOut() {
    try {
      await request('/api/auth/logout', {});
      setUser(null);
      setNotice('');
    } catch {
      setNotice(t('Could not sign out. Try again.', 'Det gick inte att logga ut. Försök igen.'));
    }
  }

  if (signingIn) {
    return <Auth t={t} lang={lang} switchLang={switchLang} onBack={() => setSigningIn(false)}
      onSignedIn={u => { setUser(u); setNotice(''); setSigningIn(false); }} />;
  }

  const lunch = page === 'lunch';
  const mobility = page === 'mobility';
  const zone = scenario?.mobility.zones.find(z => z.zone === zoneId);
  const zoneName = config?.zones.find(z => z.id === zoneId)[lang];
  const date = scenario && new Intl.DateTimeFormat(locale, { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date(`${scenario.date}T12:00`));
  const pages = {
    mobility: ['↔', t('Smart Mobility', 'Smart mobilitet'), t('See if there are enough shuttle seats, hour by hour.', 'Se om platserna på bussarna räcker, timme för timme.')],
    crowd: ['◉', t('Crowd Planning', 'Besöksplanering'), t('See how busy each hour gets.', 'Se hur mycket folk det blir varje timme.')],
    lunch: ['◐', t('Lunch Planning', 'Lunchplanering'), t('See how many lunch guests to expect when lifts stop.', 'Se hur många lunchgäster som kommer när liftar står still.')],
  };
  const shared = { t, fmt, lang, page, inputs, change, scenario, zone };

  return (
    <>
      <header><div className="shell top">
        <div className="brand"><span className="logo">Å</span><span>Smart Åre<small>{t('Travel, visitors and lunch', 'Resor, besökare och lunch')}</small></span></div>
        <div className="top-right">
          {user && <span className="account-name" title={user.username}>{user.username}</span>}
          {user
            ? <button className="lang" onClick={signOut}>{t('Sign out', 'Logga ut')}</button>
            : <button className="lang" onClick={() => setSigningIn(true)}>{t('Sign in', 'Logga in')}</button>}
          <span className="demo-tag"><i />Demo</span>
          <button className="lang" onClick={switchLang} aria-label={t('Byt till svenska', 'Switch to English')}>{lang === 'en' ? 'SV' : 'EN'}</button>
        </div>
      </div></header>
      <div className="shell layout">
        <aside>
          <nav aria-label={t('Pages', 'Sidor')}>
            {Object.entries(pages).map(([id, [icon, label]]) => (
              <button key={id} className={page === id ? 'active' : ''} aria-current={page === id ? 'page' : undefined} onClick={() => setPage(id)}><span aria-hidden="true">{icon}</span>{label}</button>
            ))}
          </nav>
          <div className="side-note">{t('Made at the Smart Åre Hackathon.', 'Gjord på Smart Åre Hackathon.')}</div>
        </aside>
        <main>
          <div className="module-heading">
            {scenario && <p className="eyebrow">{lunch ? date : `${zoneName} · ${date}`}</p>}
            <h1>{pages[page][1]}</h1>
            <p className="intro">{pages[page][2]}</p>
          </div>
          {notice && <div className="notice" role="status">{notice}</div>}
          {failed && <div className="notice" role="alert">{t('Cannot reach the server. The numbers may be out of date.', 'Servern svarar inte. Siffrorna kan vara gamla.')}</div>}
          <div className="notice">{t('The lifts are real, from SkiStar. Visitor and restaurant numbers are made up for this demo.', 'Liftarna är verkliga och kommer från SkiStar. Siffrorna för besökare och restauranger är påhittade för demon.')}</div>
          {scenario && (
            <>
              {!lunch && <Answer {...shared} role={role} setRole={setRole} />}
              <Settings {...shared} config={config} zoneId={zoneId} setZoneId={setZoneId} reset={reset} live={live} loadLive={loadLive} />
              {lunch ? <Lunch {...shared} config={config} /> : <HourlyFlow {...shared} />}
              {mobility && <Journeys {...shared} />}
              <Lifts {...shared} config={config} />
              <Assistant key={page + lang} {...shared} zoneName={zoneName} signedIn={!!user} onExpired={() => setUser(null)} />
            </>
          )}
          <footer>Smart Åre</footer>
        </main>
      </div>
    </>
  );
}
