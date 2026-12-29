export default function Lifts({ t, scenario, real, live, config }) {
  const { lifts_open: open, lifts_expected: expected } = scenario.all;
  const stopped = real ? t('Stopped', 'Står still') : t('May stop', 'Kan stå still');
  const states = {
    '': real ? t('Open', 'Öppen') : t('Should run', 'Väntas gå'),
    wind: stopped,
    other: stopped,
    technical: stopped,
    not_in_season: t('Not open yet', 'Inte öppen än'),
    outside_hours: t('Closed at lunch', 'Stängd vid lunch'),
  };
  const limits = config.wind_stop_ms;
  return (
    <details className="panel lifts" id="lifts">
      <summary>
        {real
          ? t(`Lifts today: ${open} of ${expected} open`, `Liftar i dag: ${open} av ${expected} öppna`)
          : t(`Lifts: ${open} of ${expected} should run`, `Liftar: ${open} av ${expected} väntas gå`)}
      </summary>
      <p className="muted">
        {real
          ? t(
              `From SkiStar at ${live.fetched_at.slice(11, 16)}.`,
              `Från SkiStar klockan ${live.fetched_at.slice(11, 16)}.`,
            )
          : t(
              `SkiStar decides which lifts run. This is our estimate from the wind: chairlifts may stop when gusts at the lift reach ${limits.chairlift} m/s, gondolas at ${limits.gondola} and drag lifts at ${limits.t_bar}.`,
              `SkiStar bestämmer vilka liftar som går. Det här är vår uppskattning utifrån vinden: stolliftar kan stå still när byvinden vid liften når ${limits.chairlift} m/s, gondoler vid ${limits.gondola} och släpliftar vid ${limits.t_bar}.`,
            )}
      </p>
      <div className="lift-areas">
        {scenario.areas.map(area => (
          <div key={area.key}>
            <h3>{area.name}</h3>
            <ul>
              {area.lifts.map(l => (
                <li key={l.lift_id} className="lift">
                  <span>
                    {l.code} {l.name.replace(`${l.code} `, '')}
                  </span>
                  <span className={`risk ${l.status === 'open' ? 'ok' : 'high'}`}>{states[l.reason]}</span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </details>
  );
}
