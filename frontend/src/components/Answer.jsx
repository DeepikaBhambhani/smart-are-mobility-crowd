import { ROLES, advise, liftAdvice } from '../advice.js';
import { openBox } from '../openBox.js';
import { comparison, toForecast } from '../forecast.js';

export default function Answer({
  t,
  lang,
  inputs,
  gust,
  real,
  whatIf,
  stops,
  forecastDay,
  scenario,
  zone,
  zoneName,
  role,
  setRole,
}) {
  const stopped = scenario.mobility.capacity_running < 0.5;
  const atSlopes = zone.zone === 'slopes';
  const lifts = liftAdvice(scenario, role, lang, real);
  const { headline, action } = stopped && atSlopes ? lifts : advise(toForecast(zone), role, lang);
  const names = {
    visitor: t('Visitors and residents', 'Besökare och boende'),
    business: t('My business', 'Mitt företag'),
    municipality: t('Municipality', 'Kommunen'),
  };
  const { lifts_open: open, lifts_expected: expected } = scenario.all;
  const reasons = [
    scenario.day.special?.[lang],
    scenario.day.reason[lang],
    { snow: t('snow', 'snö'), mild: t('mild weather', 'milt väder') }[inputs.weather],
    inputs.event > 0 && t(`event +${inputs.event}%`, `evenemang +${inputs.event} %`),
    gust > 0 &&
      t(`gusts of ${gust} m/s at the summit`, `byvind ${gust} m/s på toppen`) +
        (whatIf !== null
          ? t(' (what if)', ' (exempel)')
          : real
            ? ' (SkiStar)'
            : forecastDay
              ? t(' (SMHI forecast)', ' (SMHI:s prognos)')
              : ''),
    stops.length > 0 &&
      t(
        `${stops.length} ${stops.length === 1 ? 'lift' : 'lifts'} stopped by you (what if)`,
        `${stops.length} ${stops.length === 1 ? 'lift' : 'liftar'} stoppade av dig (exempel)`,
      ),
    real
      ? t(`${open} of ${expected} lifts running`, `${open} av ${expected} liftar igång`)
      : t(`${open} of ${expected} lifts expected to run`, `${open} av ${expected} liftar väntas gå`),
  ].filter(Boolean);
  return (
    <section className="panel answer">
      <div className="role-row" role="group" aria-label={t('Show for', 'Visa för')}>
        <span className="muted" aria-hidden="true">
          {t('Show for', 'Visa för')}
        </span>
        {ROLES.map(r => (
          <button key={r} className="lang" aria-pressed={role === r} onClick={() => setRole(r)}>
            {names[r]}
          </button>
        ))}
      </div>
      <h3>
        {t('Crowd forecast', 'Besöksprognos')}: {zoneName}
      </h3>
      <div aria-live="polite">
        <h2>{headline}</h2>
        <p>{comparison(toForecast(zone), lang)}</p>
        <p className="intro">{action}</p>
        {stopped && !atSlopes && (
          <p className="result">
            {lifts.headline}. {lifts.action}.
          </p>
        )}
      </div>
      <p className="muted">
        {t('Based on', 'Bygger på')}: {reasons.join(', ')}.{' '}
        <a href="#how" onClick={() => openBox('how')}>
          {t('How we count', 'Så räknar vi')}
        </a>
      </p>
    </section>
  );
}
