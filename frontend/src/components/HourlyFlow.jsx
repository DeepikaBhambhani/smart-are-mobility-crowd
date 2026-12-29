import { LEVELS, levelFor } from '../forecast.js';

export default function HourlyFlow({ t, zone }) {
  const percent = t('%', ' %');
  const maximum = Math.max(1, ...zone.hours.flatMap(h => [h.index, h.normal_index]));
  return (
    <section className="panel">
      <div className="panel-head">
        <h2>{t('How busy, hour by hour', 'Hur mycket folk, timme för timme')}</h2>
        <span className="muted">
          {t(
            '100% is the busiest hour of a normal weekend day',
            '100 % är timmen med mest folk en vanlig helg',
          )}
        </span>
      </div>
      <div className="legend">
        <span>
          <i className="legend-demand" />
          {t('This day', 'Den här dagen')}
        </span>
        <span>
          <i className="legend-high" />
          {t(...LEVELS.high)}
        </span>
        <span>
          <i className="legend-limit" />
          {t('Normal weekend day', 'Vanlig helg')}
        </span>
      </div>
      <div
        className="hour-chart"
        role="img"
        aria-label={t(
          'Chart of how busy each hour is compared with a normal weekend day',
          'Diagram över hur mycket folk det är varje timme jämfört med en vanlig helg',
        )}
      >
        {zone.hours.map(h => (
          <div className="hour-col" key={h.hour}>
            <div className="hour-bars">
              <div
                title={`${h.index}${percent}`}
                className={`demand-bar ${levelFor(h.index) === 'high' ? 'exceeds' : ''}`}
                style={{ height: `${(100 * h.index) / maximum}%` }}
              />
              <div
                title={`${h.normal_index}${percent}`}
                className="limit-bar"
                style={{ height: `${(100 * h.normal_index) / maximum}%` }}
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
                <th>{t('This day', 'Den här dagen')}</th>
                <th>{t('Normal weekend day', 'Vanlig helg')}</th>
                <th>{t('How busy', 'Hur mycket folk')}</th>
              </tr>
            </thead>
            <tbody>
              {zone.hours.map(h => {
                const level = levelFor(h.index);
                return (
                  <tr key={h.hour}>
                    <td>{h.hour}</td>
                    <td>{`${h.index}${percent}`}</td>
                    <td>{`${h.normal_index}${percent}`}</td>
                    <td>
                      <span className={`risk ${level === 'high' ? 'high' : 'ok'}`}>
                        {t(...LEVELS[level])}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </details>
    </section>
  );
}
