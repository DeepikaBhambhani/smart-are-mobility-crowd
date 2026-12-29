import React from 'react';
import Select from './Select.jsx';

export default function Insights({ t, fmt, lang, mobility, scenario, change, result }) {
  const gap = fmt(result.max_gap);
  const peak = fmt(result.peak.visitors);
  return (
    <section className="panel">
      <h2>{t('Planning insights', 'Planeringsinsikter')}</h2>
      <p className="result">{!mobility
        ? t(`Peak modeled flow is ${peak} people/hour at ${result.peak.hour}. Compare other time windows and demand assumptions. The threshold is fictional, not a safety limit.`,
          `Högsta modellerade flöde är ${peak} personer/timme kl. ${result.peak.hour}. Jämför andra tidsfönster och antaganden. Gränsen är fiktiv, inte en säkerhetsgräns.`)
        : result.max_gap
          ? t(`The scenario has a peak seat gap of ${gap}. In this model, ${result.extra_needed} more 45-seat departures per hour would cover that gap. Validate availability and feasibility with transport operators.`,
            `Scenariot har ett största platsgap på ${gap}. I modellen täcker ytterligare ${result.extra_needed} avgångar med 45 platser per timme gapet. Verifiera genomförbarheten med trafikoperatörerna.`)
          : t('Illustrative seat capacity covers modeled hourly demand. This is not a service guarantee.', 'Illustrativ platskapacitet täcker den modellerade efterfrågan per timme. Detta är inte en servicegaranti.')}</p>
      {mobility && (
        <>
          <h3>{t('Illustrative journey comparison', 'Illustrativ resejämförelse')}</h3>
          <Select label={t('Rank by', 'Rangordna efter')} value={scenario.priority} onChange={v => change('priority', v)} options={[
            ['time', t('Time', 'Tid')], ['cost', t('Cost', 'Kostnad')], ['carbon', t('Emissions', 'Utsläpp')],
          ]} />
          <div className="table-wrap">
            <table>
              <thead><tr><th>{t('Mode', 'Färdsätt')}</th><th>{t('Minutes', 'Minuter')}</th><th>SEK</th><th>kg CO₂</th></tr></thead>
              <tbody>{result.routes.map(r => <tr key={r.id}><td>{r[lang]}</td><td>{r.minutes}</td><td>{r.sek}</td><td>{r.co2}</td></tr>)}</tbody>
            </table>
          </div>
          <p className="muted">{t('Fictional journey, costs and emissions; not actual routes or fares.', 'Fiktiv resa, kostnader och utsläpp; inte verkliga rutter eller priser.')}</p>
        </>
      )}
    </section>
  );
}
