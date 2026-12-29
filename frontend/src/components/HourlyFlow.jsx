import React from 'react';

export default function HourlyFlow({ t, fmt, mobility, result }) {
  const series = result.hours.map(h => ({
    hour: h.hour, value: mobility ? h.demand : h.visitors, limit: mobility ? h.seats : result.capacity,
  }));
  const maximum = Math.max(1, ...series.flatMap(h => [h.value, h.limit]));
  return (
    <section className="panel">
      <div className="panel-head">
        <h2>{mobility ? t('Hourly transport capacity', 'Transportkapacitet per timme') : t('Hourly visitor flow', 'Besöksflöde per timme')}</h2>
        <span className="muted">{t('People / hour', 'Personer / timme')}</span>
      </div>
      <div className="legend">
        <span><i className="legend-demand" />{mobility ? t('Demand', 'Efterfrågan') : t('Visitors', 'Besökare')}</span>
        <span><i className="legend-limit" />{mobility ? t('Seats', 'Platser') : t('Planning threshold', 'Planeringsgräns')}</span>
      </div>
      <div className="hour-chart" role="img" aria-label={mobility ? t('Hourly demand and seats chart', 'Diagram över efterfrågan och platser') : t('Hourly visitors and threshold chart', 'Diagram över besökare och planeringsgräns')}>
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
            <th>{mobility ? t('Seat demand', 'Platsbehov') : t('Visitors', 'Besökare')}</th>
            <th>{mobility ? t('Seats', 'Platser') : t('Threshold', 'Gräns')}</th>
            <th>{mobility ? t('Seat gap', 'Platsgap') : t('Utilization', 'Belastning')}</th>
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
    </section>
  );
}
