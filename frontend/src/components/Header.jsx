import Mountains from './Mountains.jsx';

export default function Header({
  t,
  lang,
  switchLang,
  pages,
  page,
  setPage,
  user,
  signIn,
  signOut,
  eyebrow,
}) {
  return (
    <header className="hero">
      <Mountains />
      <div className="shell top">
        <div className="brand">
          <span className="logo">Å</span>
          <span>
            Smart Åre<small>{t('See the peak coming', 'Se när det blir mycket folk')}</small>
          </span>
        </div>
        <nav aria-label={t('Pages', 'Sidor')}>
          {Object.entries(pages).map(([id, [label]]) => (
            <button
              key={id}
              className={page === id ? 'active' : ''}
              aria-current={page === id ? 'page' : undefined}
              onClick={() => setPage(id)}
            >
              {label}
            </button>
          ))}
        </nav>
        <div className="top-right">
          {user && (
            <span className="account-name" title={user.username}>
              {user.username}
            </span>
          )}
          {user ? (
            <button className="lang" onClick={signOut}>
              {t('Sign out', 'Logga ut')}
            </button>
          ) : (
            <button className="lang" onClick={signIn}>
              {t('Sign in', 'Logga in')}
            </button>
          )}
          <button
            className="lang"
            onClick={switchLang}
            aria-label={t('Byt till svenska', 'Switch to English')}
          >
            {lang === 'en' ? 'SV' : 'EN'}
          </button>
          <span className="demo-tag">Demo</span>
        </div>
      </div>
      <div className="shell module-heading">
        {eyebrow && <p className="eyebrow">{eyebrow}</p>}
        <h1>{pages[page][0]}</h1>
        <p className="intro">{pages[page][1]}</p>
        <p className="source">
          {t(
            "Today's lifts come from SkiStar and the wind forecast from SMHI. How busy it gets is our estimate, not a count of people. Restaurant and travel numbers are made up for this demo.",
            'Dagens liftar kommer från SkiStar och vindprognosen från SMHI. Hur mycket folk det blir är vår uppskattning, inte en räkning. Siffrorna för restauranger och resor är påhittade för demon.',
          )}
        </p>
      </div>
    </header>
  );
}
