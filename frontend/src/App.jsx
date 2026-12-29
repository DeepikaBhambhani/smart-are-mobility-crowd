import { useEffect, useState } from 'react';
import { request } from './api.js';
import Answer from './components/Answer.jsx';
import Assistant from './components/Assistant.jsx';
import Auth from './components/Auth.jsx';
import Header from './components/Header.jsx';
import HourlyFlow from './components/HourlyFlow.jsx';
import Journeys from './components/Journeys.jsx';
import Lifts from './components/Lifts.jsx';
import Lunch, { Guesses } from './components/Lunch.jsx';
import Settings from './components/Settings.jsx';
import Week from './components/Week.jsx';
import { useScenario } from './useScenario.js';

export default function App() {
  const [lang, setLang] = useState('en');
  const [user, setUser] = useState(null);
  const [signingIn, setSigningIn] = useState(false);
  const [notice, setNotice] = useState('');
  const [role, setRole] = useState('visitor');
  const [page, setPage] = useState('crowd');
  const [zoneId, setZoneId] = useState('village');
  const data = useScenario();
  const { config, scenario, week } = data;

  const t = (en, sv) => (lang === 'sv' ? sv : en);
  const locale = lang === 'sv' ? 'sv-SE' : 'en-GB';
  const fmt = n => new Intl.NumberFormat(locale).format(n);
  const switchLang = () => setLang(lang === 'en' ? 'sv' : 'en');

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);
  // Nobody has to sign in, so a missing session is not an error.
  useEffect(() => {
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

  const mobility = page === 'mobility';
  const staffing = !mobility && role === 'business';
  const zone = scenario?.mobility.zones.find(z => z.zone === zoneId);
  const zoneName = config?.zones.find(z => z.id === zoneId)[lang];
  const date =
    scenario &&
    new Intl.DateTimeFormat(locale, { weekday: 'long', day: 'numeric', month: 'long' }).format(
      new Date(`${scenario.date}T12:00`),
    );
  const pages = {
    crowd: [
      t('High-season planning', 'Planera högsäsongen'),
      t(
        'See how busy it will be before you staff, shop or travel.',
        'Se hur mycket folk det blir innan du bemannar, handlar eller reser.',
      ),
    ],
    mobility: [
      t('Getting around', 'Ta sig runt'),
      t(
        'See if there are enough shuttle seats, hour by hour.',
        'Se om platserna på bussarna räcker, timme för timme.',
      ),
    ],
  };
  const shared = { ...data, t, fmt, lang, page, zone };

  return (
    <>
      <Header
        t={t}
        lang={lang}
        switchLang={switchLang}
        pages={pages}
        page={page}
        setPage={setPage}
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
                <Answer
                  {...shared}
                  role={role}
                  setRole={setRole}
                  onTravel={() => {
                    setPage('mobility');
                    window.scrollTo(0, 0);
                  }}
                />
                <Settings {...shared} zoneId={zoneId} setZoneId={setZoneId} />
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
            {staffing && <Lunch {...shared} />}
            <HourlyFlow {...shared} showStats={mobility} />
            {mobility && <Journeys {...shared} />}
            {staffing && <Guesses {...shared} />}
            <Lifts {...shared} />
            <Assistant
              key={page + lang}
              {...shared}
              zoneName={zoneName}
              signedIn={!!user}
              onExpired={() => setUser(null)}
            />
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
