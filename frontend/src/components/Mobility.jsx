import React from 'react';
import { Range, Select } from './Fields.jsx';

export default function Mobility({ t, fmt, lang, scenario, change, result }) {
  const max = Math.max(1, ...result.hours.flatMap(h => [h.demand, h.seats]));
  return (
    <section className="panel">
      <h2>{t('Smart mobility', 'Smart mobilitet')}</h2>
      <dl className="stats">
        <div><dt>{t('Seats needed in the busiest hour', 'Platser som behövs som mest')}</dt><dd>{fmt(result.peak.demand)}</dd></div>
        <div><dt>{t('Seats available each hour', 'Tillgängliga platser per timme')}</dt><dd>{fmt(result.peak.seats)}</dd></div>
        <div><dt>{t('Largest shortage', 'Största platsbristen')}</dt><dd>{fmt(result.max_gap)}</dd></div>
      </dl>
      <div className="fields">
        <Range label={t('Extra shuttle departures each hour', 'Extra pendelbussar per timme')} max={10} value={scenario.extra} onChange={v => change('extra', v)} />
      </div>
      <p className="finding" role="status">{result.max_gap
        ? t(`${fmt(result.max_gap)} people would be left without a seat. ${result.extra_needed} more 45 seat departures an hour would fix that.`,
          `${fmt(result.max_gap)} personer skulle bli utan plats. Det krävs ${result.extra_needed} avgångar till per timme med 45 platser.`)
        : t('There are enough seats for everyone all day.', 'Platserna räcker till alla hela dagen.')}</p>
      <div className="bars" role="img" aria-label={t('Seats needed compared with seats available, hour by hour', 'Platser som behövs jämfört med tillgängliga platser, timme för timme')}>
        {result.hours.map(h => (
          <div key={h.hour}>
            <div className="bar-area">
              <i className={h.gap ? 'need short' : 'need'} style={{ height: `${(100 * h.demand) / max}%` }} />
              <i className="seats" style={{ height: `${(100 * h.seats) / max}%` }} />
            </div>
            <span>{h.hour.slice(0, 2)}</span>
          </div>
        ))}
      </div>
      <div className="legend">
        <span><i className="key need" />{t('Needed', 'Behövs')}</span>
        <span><i className="key short" />{t('Needed, not enough seats', 'Behövs, platserna räcker inte')}</span>
        <span><i className="key seats" />{t('Available', 'Tillgängliga')}</span>
      </div>
      <div className="panel-head journeys">
        <h3>{t('Ways to get there', 'Sätt att ta sig dit')}</h3>
        <Select label={t('Rank by', 'Sortera efter')} value={scenario.priority} onChange={v => change('priority', v)} options={[
          ['time', t('Time', 'Tid')], ['cost', t('Price', 'Pris')], ['carbon', t('Emissions', 'Utsläpp')],
        ]} />
      </div>
      <div className="table-wrap">
        <table>
          <thead><tr>
            <th>{t('Transport', 'Färdsätt')}</th><th className="num">{t('Minutes', 'Minuter')}</th><th className="num">{t('Price, SEK', 'Pris, kr')}</th><th className="num">{t('CO₂, kg', 'CO₂, kg')}</th>
          </tr></thead>
          <tbody>{result.routes.map(r => (
            <tr key={r.id}><td>{r[lang]}</td><td className="num">{r.minutes}</td><td className="num">{r.sek}</td><td className="num">{fmt(r.co2)}</td></tr>
          ))}</tbody>
        </table>
      </div>
    </section>
  );
}
