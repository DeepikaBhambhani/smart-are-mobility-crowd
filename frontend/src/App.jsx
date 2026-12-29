import React, { useEffect, useState } from 'react';
import { request } from './api.js';
import Answer from './components/Answer.jsx';
import Assistant from './components/Assistant.jsx';
import Auth from './components/Auth.jsx';
import HourlyFlow from './components/HourlyFlow.jsx';
import Journeys from './components/Journeys.jsx';
import Lifts from './components/Lifts.jsx';
import Lunch, { Guesses } from './components/Lunch.jsx';
import Settings from './components/Settings.jsx';
import Week from './components/Week.jsx';

const START = { weather: 'normal', event: 0, extra: 0, priority: 'time', estimates: {} };

export default function App() {
  const [lang, setLang] = useState('en');
  const [user, setUser] = useState(null);
  const [signingIn, setSigningIn] = useState(false);
  const [notice, setNotice] = useState('');
  const [role, setRole] = useState('visitor');
  const [page, setPage] = useState('crowd');
  const [zoneId, setZoneId] = useState('village');
  const [config, setConfig] = useState(null);
  const [inputs, setInputs] = useState(START);
  const [scenario, setScenario] = useState(null);
  const [failed, setFailed] = useState(false);
  const [live, setLive] = useState(null);
  const [forecast, setForecast] = useState(null);
  const [week, setWeek] = useState(null);
  // Wind for a "what if", or null to follow SkiStar and SMHI.
  const [whatIf, setWhatIf] = useState(null);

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
    request('/api/forecast').then(setForecast).catch(() => setForecast({ days: [] }));
  }, []);

  // SkiStar decides which lifts run, so today's status always comes from them.
  useEffect(() => {
    request('/api/live?refresh=true').then(setLive).catch(() => setLive({}));
  }, []);
  useEffect(() => {
    request('/api/week').then(w => setWeek(w.days)).catch(() => {});
  }, [live]);

  const isToday = !!config && inputs.date === config.today;
  const real = isToday && live?.date === inputs.date && whatIf === null;
  const forecastDay = forecast?.days.find(d => d.date === inputs.date);
  const gust = whatIf ?? (real ? live.gust_ms : forecastDay?.summit_gust_ms ?? 0);
  const closed = real ? live.closed.join(',') : '';

  useEffect(() => {
    if (!inputs.date) return undefined;
    let current = true;
    // A short wait keeps a slider drag from sending a request per step.
    const timer = setTimeout(() => {
      const { estimates, ...rest } = inputs;
      request(`/api/scenario?${new URLSearchParams({ ...rest, gust, closed, ...estimates })}`)
        .then(s => { if (current) { setScenario(s); setFailed(false); } })
        .catch(() => { if (current) setFailed(true); });
    }, 60);
    return () => { current = false; clearTimeout(timer); };
  }, [inputs, gust, closed]);

  const change = (name, value) => {
    if (name === 'date') setWhatIf(null);
    setInputs(i => ({ ...i, [name]: value }));
  };
  const reset = () => { setWhatIf(null); setInputs({ ...START, date: config.default_date }); };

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

  const mobility = page === 'mobility';
  const staffing = !mobility && role === 'business';
  const zone = scenario?.mobility.zones.find(z => z.zone === zoneId);
  const zoneName = config?.zones.find(z => z.id === zoneId)[lang];
  const date = scenario && new Intl.DateTimeFormat(locale, { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date(`${scenario.date}T12:00`));
  const pages = {
    crowd: [t('High-season planning', 'Planera högsäsongen'), t('See how busy it will be before you staff, shop or travel.', 'Se hur mycket folk det blir innan du bemannar, handlar eller reser.')],
    mobility: [t('Getting around', 'Ta sig runt'), t('See if there are enough shuttle seats, hour by hour.', 'Se om platserna på bussarna räcker, timme för timme.')],
  };
  const shared = { t, fmt, lang, page, inputs, change, scenario, zone, gust, real, live, isToday, whatIf, forecast, forecastDay };

  return (
    <>
      <header className="hero">
        <div className="hero-art" aria-hidden="true"><div className="peak p1" /><div className="peak p2" /><div className="peak p3" /><div className="lake" /></div>
        <div className="shell top">
          <div className="brand"><span className="logo">Å</span><span>Smart Åre<small>{t('See the peak coming', 'Se när det blir mycket folk')}</small></span></div>
          <nav aria-label={t('Pages', 'Sidor')}>
            {Object.entries(pages).map(([id, [label]]) => (
              <button key={id} className={page === id ? 'active' : ''} aria-current={page === id ? 'page' : undefined} onClick={() => setPage(id)}>{label}</button>
            ))}
          </nav>
          <div className="top-right">
            {user && <span className="account-name" title={user.username}>{user.username}</span>}
            {user
              ? <button className="lang" onClick={signOut}>{t('Sign out', 'Logga ut')}</button>
              : <button className="lang" onClick={() => setSigningIn(true)}>{t('Sign in', 'Logga in')}</button>}
            <button className="lang" onClick={switchLang} aria-label={t('Byt till svenska', 'Switch to English')}>{lang === 'en' ? 'SV' : 'EN'}</button>
            <span className="demo-tag">Demo</span>
          </div>
        </div>
        <div className="shell module-heading">
          {scenario && <p className="eyebrow">{`${zoneName} · ${date}`}</p>}
          <h1>{pages[page][0]}</h1>
          <p className="intro">{pages[page][1]}</p>
          <p className="source">{t('Today\'s lifts come from SkiStar and the wind forecast from SMHI. How busy it gets is our estimate, not a count of people. Restaurant and travel numbers are made up for this demo.', 'Dagens liftar kommer från SkiStar och vindprognosen från SMHI. Hur mycket folk det blir är vår uppskattning, inte en räkning. Siffrorna för restauranger och resor är påhittade för demon.')}</p>
        </div>
      </header>
      <main>
        <div className="band"><div className="shell">
          {scenario && (
            <div className="band-grid">
              <Answer {...shared} role={role} setRole={setRole} onTravel={() => { setPage('mobility'); window.scrollTo(0, 0); }} />
              <Settings {...shared} config={config} zoneId={zoneId} setZoneId={setZoneId} reset={reset} setWhatIf={setWhatIf} />
            </div>
          )}
          {scenario && week?.length > 0 && <Week {...shared} days={week} zoneId={zoneId} today={config.today} />}
          {notice && <div className="notice" role="status">{notice}</div>}
          {failed && <div className="notice" role="alert">{t('Cannot reach the server. The numbers may be out of date.', 'Servern svarar inte. Siffrorna kan vara gamla.')}</div>}
        </div></div>
        {scenario && (
          <div className="shell body">
            {staffing && <Lunch {...shared} />}
            <HourlyFlow {...shared} showStats={mobility} />
            {mobility && <Journeys {...shared} />}
            {staffing && <Guesses {...shared} config={config} />}
            <Lifts {...shared} config={config} />
            <Assistant key={page + lang} {...shared} zoneName={zoneName} signedIn={!!user} onExpired={() => setUser(null)} />
          </div>
        )}
      </main>
      <footer><div className="shell">
        <strong>Smart Åre</strong>
        <p>{t('A prototype from the Smart Åre Hackathon. This is not an official Åre kommun website.', 'En prototyp från Smart Åre Hackathon. Det här är inte Åre kommuns officiella webbplats.')}</p>
      </div></footer>
    </>
  );
}
