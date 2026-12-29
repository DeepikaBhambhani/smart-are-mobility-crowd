import React from 'react';

export default function Lifts({ t, inputs, change, scenario, config }) {
  const { lifts_open: open, lifts_expected: expected } = scenario.all;
  const toggle = id => change('closed', inputs.closed.includes(id) ? inputs.closed.filter(x => x !== id) : [...inputs.closed, id]);
  const states = {
    '': t('Running', 'Igång'), wind: t('Wind', 'Vind'), other: t('Stopped', 'Stoppad'), technical: t('Fault', 'Tekniskt fel'),
    not_in_season: t('Not open yet', 'Inte öppen än'), outside_hours: t('Closed at lunch', 'Stängd vid lunch'),
  };
  const limits = config.wind_stop_ms;
  return (
    <details className="panel lifts">
      <summary>{t(`Lifts: ${open} of ${expected} running`, `Liftar: ${open} av ${expected} igång`)}</summary>
      <div className="panel-head">
        <p className="muted">{t('Click a lift to stop it or start it again.', 'Klicka på en lift för att stoppa eller starta den.')}</p>
        {inputs.closed.length > 0 && <button className="lang" onClick={() => change('closed', [])}>{t('Start all', 'Starta alla')}</button>}
      </div>
      <div className="lift-areas">
        {scenario.areas.map(area => (
          <div key={area.key}>
            <h3>{area.name}</h3>
            {area.lifts.map(l => (
              <button key={l.lift_id} className="lift" aria-pressed={inputs.closed.includes(l.lift_id)}
                disabled={['not_in_season', 'outside_hours', 'wind'].includes(l.reason)} onClick={() => toggle(l.lift_id)}>
                <span>{l.code} {l.name.replace(`${l.code} `, '')}</span>
                <span className={`risk ${l.status === 'open' ? 'ok' : 'high'}`}>{states[l.reason]}</span>
              </button>
            ))}
          </div>
        ))}
      </div>
      <p className="muted">{t(
        `Our guess: chairlifts stop when gusts at the lift reach ${limits.chairlift} m/s, gondolas at ${limits.gondola} and drag lifts at ${limits.t_bar}. The wind is weaker lower down.`,
        `Vår gissning: stolliftar stannar när byvinden vid liften når ${limits.chairlift} m/s, gondoler vid ${limits.gondola} och släpliftar vid ${limits.t_bar}. Det blåser mindre längre ner.`)}</p>
    </details>
  );
}
