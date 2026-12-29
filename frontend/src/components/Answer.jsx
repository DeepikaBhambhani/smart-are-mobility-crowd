import { ROLES, advise, liftAdvice } from '../advice.js';
import { comparison, toForecast } from '../forecast.js';

export default function Answer({
  t,
  lang,
  page,
  inputs,
  gust,
  real,
  whatIf,
  forecastDay,
  scenario,
  zone,
  role,
  setRole,
  onTravel,
}) {
  const stopped = scenario.mobility.capacity_running < 0.5;
  const atSlopes = zone.zone === 'slopes';
  const lifts = liftAdvice(scenario, role, lang, real);
  const { headline, action } = stopped && atSlopes ? lifts : advise(toForecast(zone), role, lang);
  const names = {
    visitor: t('Visitor', 'Besökare'),
    resident: t('Resident', 'Boende'),
    business: t('Business', 'Företag'),
  };
  const { lifts_open: open, lifts_expected: expected } = scenario.all;
  const reasons = [
    {
      weekday: t('weekday', 'vardag'),
      weekend: t('weekend', 'helg'),
      holiday: t('school holiday', 'skollov'),
    }[scenario.mobility.day],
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
    real
      ? t(`${open} of ${expected} lifts running`, `${open} av ${expected} liftar igång`)
      : t(`${open} of ${expected} lifts expected to run`, `${open} av ${expected} liftar väntas gå`),
  ].filter(Boolean);
  return (
    <section className="panel answer">
      <div className="role-row" role="group" aria-label={t('I am a', 'Jag är')}>
        <span className="muted" aria-hidden="true">
          {t('I am a', 'Jag är')}
        </span>
        {ROLES.map(r => (
          <button key={r} className="lang" aria-pressed={role === r} onClick={() => setRole(r)}>
            {names[r]}
          </button>
        ))}
      </div>
      <h3>{t('Crowd forecast', 'Besöksprognos')}</h3>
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
        {t('Based on', 'Bygger på')}: {reasons.join(', ')}
      </p>
      {page === 'crowd' && role === 'visitor' && (
        <button className="lang travel" onClick={onTravel}>
          {t('See how to get around', 'Se hur du tar dig runt')}
        </button>
      )}
    </section>
  );
}
