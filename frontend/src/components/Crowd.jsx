import React from 'react';
import { peakHours } from '../advice.js';
import { Piste, levelName } from './levels.jsx';

export default function Crowd({ t, fmt, result, forecast }) {
  return (
    <section className="panel">
      <h2>{t('Crowd planning', 'Besöksplanering')}</h2>
      <dl className="stats">
        <div><dt>{t('Visitors in the busiest hour', 'Besökare som mest per timme')}</dt><dd>{fmt(result.peak.visitors)}</dd></div>
        <div><dt>{t('Busiest time', 'Mest folk')}</dt><dd>{peakHours(forecast).join(', ')}</dd></div>
        <div><dt>{t('Hours at or over the limit', 'Timmar vid eller över gränsen')}</dt><dd>{result.crowd_hours}</dd></div>
      </dl>
      <div className="table-wrap">
        <table>
          <thead><tr>
            <th>{t('Hour', 'Timme')}</th><th>{t('Level', 'Nivå')}</th>
            <th className="num">{t('Visitors', 'Besökare')}</th><th className="num">{t('Share of limit', 'Andel av gränsen')}</th>
          </tr></thead>
          <tbody>{forecast.hours.map((h, i) => (
            <tr key={h.hour}>
              <td>{h.hour}</td>
              <td><span className="level"><Piste level={h.level} />{levelName(h.level, t)}</span></td>
              <td className="num">{fmt(h.visitors)}</td>
              <td className="num">{result.hours[i].utilization}{t('%', ' %')}</td>
            </tr>
          ))}</tbody>
        </table>
      </div>
      <p className="muted">{t(`The limit of ${fmt(result.capacity)} visitors an hour is an example for planning, not a safety limit.`, `Gränsen på ${fmt(result.capacity)} besökare per timme är ett planeringsexempel, inte en säkerhetsgräns.`)}</p>
    </section>
  );
}
