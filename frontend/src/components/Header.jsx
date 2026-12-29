import Mountains from './Mountains.jsx';

// The lift list is folded, so a link to it has to open it as well.
function openLifts() {
  const list = document.getElementById('lifts');
  if (list) list.open = true;
}

export default function Header({ t, lang, switchLang, accounts, user, signIn, signOut, eyebrow }) {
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
        <nav aria-label={t('On this page', 'På sidan')}>
          <a href="#parking">
            {t('Parking and roads', 'Parkering och vägar')} <span aria-hidden="true">↓</span>
          </a>
          <a href="#lifts" onClick={openLifts}>
            {t('Lifts', 'Liftar')} <span aria-hidden="true">↓</span>
          </a>
        </nav>
        <div className="top-right">
          {user && (
            <span className="account-name" title={user.username}>
              {user.username}
            </span>
          )}
          {accounts && (
            <button className="lang" onClick={user ? signOut : signIn}>
              {user ? t('Sign out', 'Logga ut') : t('Sign in', 'Logga in')}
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
        <h1>{t('High-season planning', 'Planera högsäsongen')}</h1>
        <p className="intro">
          {t(
            'See how busy it will be before you staff, shop or travel.',
            'Se hur mycket folk det blir innan du bemannar, handlar eller reser.',
          )}
        </p>
        <p className="source">
          {t(
            "Today's lifts come from SkiStar and the wind forecast from SMHI. How busy it gets is our estimate, not a count of people. Restaurant numbers are made up for this demo.",
            'Dagens liftar kommer från SkiStar och vindprognosen från SMHI. Hur mycket folk det blir är vår uppskattning, inte en räkning. Siffrorna för restauranger är påhittade för demon.',
          )}
        </p>
      </div>
    </header>
  );
}
