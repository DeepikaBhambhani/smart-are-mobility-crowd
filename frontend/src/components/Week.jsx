import { LEVELS, levelFor } from '../forecast.js';

export default function Week({ t, lang, days, zoneId, today, inputs, change }) {
  const format = new Intl.DateTimeFormat(lang === 'sv' ? 'sv-SE' : 'en-GB', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  });
  const wind = day => {
    const { stopped, live, summit_gust_ms: gust } = day;
    if (gust === null) return t('No wind forecast', 'Ingen vindprognos');
    if (!stopped.length) return t(`Wind ${gust} m/s`, `Vind ${gust} m/s`);
    const lifts =
      stopped.length === 1 ? stopped[0] : t(`${stopped.length} lifts`, `${stopped.length} liftar`);
    return live
      ? t(`${lifts} stopped`, `${lifts} står still`)
      : t(`${lifts} may stop`, `${lifts} kan stå still`);
  };
  return (
    <section className="panel week">
      <div className="panel-head">
        <h2>{t('The next 7 days', 'De närmaste 7 dagarna')}</h2>
        <span className="muted">
          {t(
            'Busiest hour compared with a normal weekend day, without events',
            'Timmen med mest folk jämfört med en vanlig helg, utan evenemang',
          )}
        </span>
      </div>
      <div className="week-days">
        {days.map(day => {
          const index = day.zones[zoneId];
          const level = levelFor(index);
          return (
            <button
              key={day.date}
              aria-pressed={inputs.date === day.date}
              onClick={() => change('date', day.date)}
            >
              <strong>
                {day.date === today ? t('Today', 'I dag') : format.format(new Date(`${day.date}T12:00`))}
              </strong>
              <span className={`risk ${level === 'high' ? 'high' : 'ok'}`}>{t(...LEVELS[level])}</span>
              <span>
                {index}
                {t('%', ' %')}
              </span>
              <span className="why">
                {day.special && <span>{day.special[lang]}</span>}
                <span className={day.stopped.length ? 'warn' : ''}>{wind(day)}</span>
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
