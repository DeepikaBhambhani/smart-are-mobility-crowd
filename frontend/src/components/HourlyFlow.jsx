import { LEVELS, levelFor } from '../forecast.js';
import Stats from './Stats.jsx';

export default function HourlyFlow({ t, fmt, page, zone: result, showStats }) {
  const mobility = page === 'mobility';
  const series = result.hours.map(h => ({
    hour: h.hour,
    value: mobility ? h.demand : h.index,
    limit: mobility ? h.seats : h.normal_index,
    high: mobility ? h.demand > h.seats : levelFor(h.index) === 'high',
  }));
  const percent = t('%', ' %');
  const maximum = Math.max(1, ...series.flatMap(h => [h.value, h.limit]));
  const stats = [
    [
      fmt(result.peak.demand),
      t('Seats needed per hour at the peak', 'Platser som behövs per timme när det är som mest'),
    ],
    [fmt(result.seats), t('Seats per hour', 'Platser per timme')],
    [fmt(result.max_gap), t('People without a seat', 'Personer utan plats')],
  ];
  return (
    <>
      {showStats && <Stats items={stats} />}
      <section className="panel">
        <div className="panel-head">
          <h2>
            {mobility
              ? t('Seats hour by hour', 'Platser timme för timme')
              : t('How busy, hour by hour', 'Hur mycket folk, timme för timme')}
          </h2>
          <span className="muted">
            {mobility
              ? t('People per hour', 'Personer per timme')
              : t(
                  '100% is the busiest hour of a normal weekend day',
                  '100 % är timmen med mest folk en vanlig helg',
                )}
          </span>
        </div>
        <div className="legend">
          <span>
            <i className="legend-demand" />
            {mobility ? t('Seats needed', 'Platser som behövs') : t('This day', 'Den här dagen')}
          </span>
          <span>
            <i className="legend-high" />
            {mobility ? t('Not enough seats', 'För få platser') : t(...LEVELS.high)}
          </span>
          <span>
            <i className="legend-limit" />
            {mobility ? t('Seats', 'Platser') : t('Normal weekend day', 'Vanlig helg')}
          </span>
        </div>
        <div
          className="hour-chart"
          role="img"
          aria-label={
            mobility
              ? t(
                  'Chart of seats needed and seats available',
                  'Diagram över platser som behövs och platser som finns',
                )
              : t(
                  'Chart of how busy each hour is compared with a normal weekend day',
                  'Diagram över hur mycket folk det är varje timme jämfört med en vanlig helg',
                )
          }
        >
          {series.map(h => (
            <div className="hour-col" key={h.hour}>
              <div className="hour-bars">
                <div
                  title={mobility ? String(h.value) : `${h.value}${percent}`}
                  className={`demand-bar ${h.high ? 'exceeds' : ''}`}
                  style={{ height: `${(100 * h.value) / maximum}%` }}
                />
                <div
                  title={mobility ? String(h.limit) : `${h.limit}${percent}`}
                  className="limit-bar"
                  style={{ height: `${(100 * h.limit) / maximum}%` }}
                />
              </div>
              <span>{h.hour.slice(0, 2)}</span>
            </div>
          ))}
        </div>
        <details className="more">
          <summary>{t('Show every hour in a table', 'Visa alla timmar i en tabell')}</summary>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>{t('Hour', 'Timme')}</th>
                  <th>
                    {mobility ? t('Seats needed', 'Platser som behövs') : t('This day', 'Den här dagen')}
                  </th>
                  <th>{mobility ? t('Seats', 'Platser') : t('Normal weekend day', 'Vanlig helg')}</th>
                  <th>{mobility ? t('Without a seat', 'Utan plats') : t('How busy', 'Hur mycket folk')}</th>
                </tr>
              </thead>
              <tbody>
                {result.hours.map(h => {
                  const level = levelFor(h.index);
                  const high = mobility ? h.gap > 0 : level === 'high';
                  return (
                    <tr key={h.hour}>
                      <td>{h.hour}</td>
                      <td>{mobility ? fmt(h.demand) : `${h.index}${percent}`}</td>
                      <td>{mobility ? fmt(h.seats) : `${h.normal_index}${percent}`}</td>
                      <td>
                        <span className={`risk ${high ? 'high' : 'ok'}`}>
                          {mobility ? fmt(h.gap) : t(...LEVELS[level])}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </details>
        {mobility && result.max_gap > 0 && (
          <p className="result">
            {t(
              `${result.extra_needed} more shuttles per hour would give everyone a seat.`,
              `${result.extra_needed} bussar till per timme skulle ge alla en plats.`,
            )}
          </p>
        )}
      </section>
    </>
  );
}
