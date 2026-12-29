import React from 'react';
import { peakHours } from '../advice.js';
import { toForecast } from '../forecast.js';
import Stats from './Stats.jsx';

export default function HourlyFlow({ t, fmt, page, zone: result }) {
  const mobility = page === 'mobility';
  const series = result.hours.map(h => ({
    hour: h.hour, value: mobility ? h.demand : h.visitors, limit: mobility ? h.seats : result.capacity,
  }));
  const maximum = Math.max(1, ...series.flatMap(h => [h.value, h.limit]));
  const stats = mobility ? [
    [fmt(result.peak.demand), t('Seats needed per hour at the peak', 'Platser som behövs per timme när det är som mest')],
    [fmt(result.seats), t('Seats per hour', 'Platser per timme')],
    [fmt(result.max_gap), t('People without a seat', 'Personer utan plats')],
  ] : [
    [fmt(result.peak.visitors), t('Visitors per hour at the peak', 'Besökare per timme när det är som mest')],
    [peakHours(toForecast(result)).join(', '), t('Busiest hours', 'Mest folk')],
    [result.crowd_hours, t('Hours over the limit', 'Timmar över gränsen')],
  ];
  return (
    <>
    <Stats items={stats} />
    <section className="panel">
      <div className="panel-head">
        <h2>{mobility ? t('Seats hour by hour', 'Platser timme för timme') : t('Visitors hour by hour', 'Besökare timme för timme')}</h2>
        <span className="muted">{t('People per hour', 'Personer per timme')}</span>
      </div>
      <div className="legend">
        <span><i className="legend-demand" />{mobility ? t('Seats needed', 'Platser som behövs') : t('Visitors', 'Besökare')}</span>
        <span><i className="legend-limit" />{mobility ? t('Seats', 'Platser') : t('Limit', 'Gräns')}</span>
      </div>
      <div className="hour-chart" role="img" aria-label={mobility ? t('Chart of seats needed and seats available', 'Diagram över platser som behövs och platser som finns') : t('Chart of visitors and the limit', 'Diagram över besökare och gränsen')}>
        {series.map(h => (
          <div className="hour-col" key={h.hour}>
            <div className="hour-bars">
              <div title={String(h.value)} className={`demand-bar ${h.value > h.limit ? 'exceeds' : ''}`} style={{ height: `${(100 * h.value) / maximum}%` }} />
              <div title={String(h.limit)} className="limit-bar" style={{ height: `${(100 * h.limit) / maximum}%` }} />
            </div>
            <span>{h.hour.slice(0, 2)}</span>
          </div>
        ))}
      </div>
      <div className="table-wrap">
        <table>
          <thead><tr>
            <th>{t('Hour', 'Timme')}</th>
            <th>{mobility ? t('Seats needed', 'Platser som behövs') : t('Visitors', 'Besökare')}</th>
            <th>{mobility ? t('Seats', 'Platser') : t('Limit', 'Gräns')}</th>
            <th>{mobility ? t('Without a seat', 'Utan plats') : t('Share of limit', 'Andel av gränsen')}</th>
          </tr></thead>
          <tbody>{result.hours.map(h => {
            const high = mobility ? h.gap > 0 : h.visitors >= result.capacity;
            return (
              <tr key={h.hour}>
                <td>{h.hour}</td>
                <td>{fmt(mobility ? h.demand : h.visitors)}</td>
                <td>{fmt(mobility ? h.seats : result.capacity)}</td>
                <td><span className={`risk ${high ? 'high' : 'ok'}`}>{mobility ? fmt(h.gap) : `${h.utilization}%`}</span></td>
              </tr>
            );
          })}</tbody>
        </table>
      </div>
      {mobility && result.max_gap > 0 && <p className="result">{t(`${result.extra_needed} more shuttles per hour would give everyone a seat.`, `${result.extra_needed} bussar till per timme skulle ge alla en plats.`)}</p>}
    </section>
    </>
  );
}
