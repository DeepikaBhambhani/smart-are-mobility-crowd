import { useEffect, useState } from 'react';
import { request } from './api.js';
import Answer from './components/Answer.jsx';
import Assistant from './components/Assistant.jsx';
import Auth from './components/Auth.jsx';
import Header from './components/Header.jsx';
import HourlyFlow from './components/HourlyFlow.jsx';
import HowWeCount from './components/HowWeCount.jsx';
import Lifts from './components/Lifts.jsx';
import Lunch, { Guesses } from './components/Lunch.jsx';
import Municipality from './components/Municipality.jsx';
import Parking from './components/Parking.jsx';
import Settings from './components/Settings.jsx';
import Week from './components/Week.jsx';
import { useScenario } from './useScenario.js';
import { VENUE_ZONE } from './venues.js';

// The question box, and the sign in it needs for Berget AI, are off unless switched on.
const QUESTIONS = import.meta.env.VITE_QUESTIONS === 'on';

export default function App() {
  const [lang, setLang] = useState('en');
  const [user, setUser] = useState(null);
  const [signingIn, setSigningIn] = useState(false);
  const [notice, setNotice] = useState('');
  const [role, setRole] = useState('visitor');
  const [venueId, setVenueId] = useState('midmountain');
  const [zoneId, setZoneId] = useState('village');
  const data = useScenario();
  const { config, scenario, week } = data;

  // A business sees the crowd forecast for the area it is in.
  const chooseVenue = id => {
    setVenueId(id);
    if (VENUE_ZONE[id]) setZoneId(VENUE_ZONE[id]);
  };
  const chooseRole = r => {
    setRole(r);
    if (r === 'business' && VENUE_ZONE[venueId]) setZoneId(VENUE_ZONE[venueId]);
  };

  const t = (en, sv) => (lang === 'sv' ? sv : en);
  const locale = lang === 'sv' ? 'sv-SE' : 'en-GB';
  const fmt = n => new Intl.NumberFormat(locale).format(n);
  const switchLang = () => setLang(lang === 'en' ? 'sv' : 'en');

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);
  // Nobody has to sign in, so a missing session is not an error.
  useEffect(() => {
    if (!QUESTIONS) return;
    request('/api/auth/me')
      .then(setUser)
      .catch(() => {});
  }, []);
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
    return (
      <Auth
        t={t}
        lang={lang}
        switchLang={switchLang}
        onBack={() => setSigningIn(false)}
        onSignedIn={u => {
          setUser(u);
          setNotice('');
          setSigningIn(false);
        }}
      />
    );
  }

  const staffing = role === 'business';
  const zone = scenario?.mobility.zones.find(z => z.zone === zoneId);
  const zoneName = config?.zones.find(z => z.id === zoneId)[lang];
  const date =
    scenario &&
    new Intl.DateTimeFormat(locale, { weekday: 'long', day: 'numeric', month: 'long' }).format(
      new Date(`${scenario.date}T12:00`),
    );
  const shared = { ...data, t, fmt, lang, role, zone, zoneName, date };

  return (
    <>
      <Header
        t={t}
        lang={lang}
        switchLang={switchLang}
        accounts={QUESTIONS}
        user={user}
        signIn={() => setSigningIn(true)}
        signOut={signOut}
        eyebrow={scenario && `${zoneName} · ${date}`}
      />
      <main>
        <div className="band">
          <div className="shell">
            {scenario && (
              <div className="band-grid">
                <Answer {...shared} setRole={chooseRole} />
                <Settings
                  {...shared}
                  zoneId={zoneId}
                  setZoneId={setZoneId}
                  venueId={venueId}
                  setVenueId={chooseVenue}
                />
              </div>
            )}
            {scenario && week?.length > 0 && (
              <Week {...shared} days={week} zoneId={zoneId} today={config.today} />
            )}
            {notice && (
              <div className="notice" role="status">
                {notice}
              </div>
            )}
            {data.failed && (
              <div className="notice" role="alert">
                {t(
                  'Cannot reach the server. The numbers may be out of date.',
                  'Servern svarar inte. Siffrorna kan vara gamla.',
                )}
              </div>
            )}
          </div>
        </div>
        {scenario && (
          <div className="shell body">
            {staffing && <Lunch {...shared} venueId={venueId} />}
            {role === 'municipality' && <Municipality {...shared} />}
            <Parking {...shared} />
            <HourlyFlow {...shared} />
            <HowWeCount {...shared} />
            {staffing && <Guesses {...shared} />}
            <Lifts {...shared} />
            {QUESTIONS && (
              <Assistant key={lang} {...shared} signedIn={!!user} onExpired={() => setUser(null)} />
            )}
          </div>
        )}
      </main>
      <footer>
        <div className="shell">
          <strong>Smart Åre</strong>
          <p>
            {t(
              'A prototype from the Smart Åre Hackathon. This is not an official Åre kommun website.',
              'En prototyp från Smart Åre Hackathon. Det här är inte Åre kommuns officiella webbplats.',
            )}
          </p>
        </div>
      </footer>
    </>
  );
}
