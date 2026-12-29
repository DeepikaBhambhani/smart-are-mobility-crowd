import { LEVELS } from '../forecast.js';
import { busiestDay, municipalityPlan } from '../municipality.js';
import { venueText } from '../venues.js';
import Stats from './Stats.jsx';

export default function Municipality({ t, fmt, lang, config, scenario, week, real }) {
  const { areas, tasks, busiest, same, full } = municipalityPlan(scenario, lang, real);
  const { venues, totals } = scenario;
  const name = id => config.zones.find(z => z.id === id)[lang];
  const percent = n => t(`${n}%`, `${n} %`);
  const coming = week?.length && busiestDay(week);
  const date =
    coming &&
    new Intl.DateTimeFormat(lang === 'sv' ? 'sv-SE' : 'en-GB', {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
    }).format(new Date(`${coming.date}T12:00`));
  return (
    <>
      <div className="section-heading">
        <h2>{t('Plan for the municipality', 'Plan för kommunen')}</h2>
        <p className="muted">
          {t(
            'The whole day in all three areas. The tasks are our suggestions.',
            'Hela dagen i alla tre områden. Uppgifterna är våra förslag.',
          )}
        </p>
      </div>
      <Stats
        items={[
          [
            percent(busiest.peak.index),
            same
              ? t('Busiest hour, the same in all areas', 'Timmen med mest folk, lika i alla områden')
              : t(`Busiest area: ${name(busiest.id)}`, `Mest folk: ${name(busiest.id)}`),
          ],
          [
            full ?? t('All day', 'Hela dagen'),
            full
              ? t('Parking in the village may be full from', 'Parkeringen i byn kan vara full från')
              : t('Parking should be fine', 'Det bör finnas parkering'),
          ],
          ...(date
            ? [
                [
                  date,
                  t(
                    `Busiest of the next 7 days: ${name(coming.area)}`,
                    `Mest folk de närmaste 7 dagarna: ${name(coming.area)}`,
                  ),
                ],
              ]
            : []),
        ]}
      />
      <section className="panel">
        <h2>{t('To do this day', 'Att göra den här dagen')}</h2>
        <ul className="tasks">
          {tasks.map(task => (
            <li key={task}>{task}</li>
          ))}
        </ul>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>{t('Area', 'Område')}</th>
                <th>{t('Busiest hours', 'Tider med mest folk')}</th>
                <th>{t('How busy', 'Hur mycket folk')}</th>
              </tr>
            </thead>
            <tbody>
              {areas.map(a => (
                <tr key={a.id}>
                  <td>{name(a.id)}</td>
                  <td>
                    {a.windows.map(w => w.join(t(' to ', ' till '))).join(t(' and ', ' och ')) ||
                      t('Calm all day', 'Lugnt hela dagen')}
                  </td>
                  <td>
                    <span className={`risk ${a.peak.level === 'high' ? 'high' : 'ok'}`}>
                      {t(...LEVELS[a.peak.level])}, {percent(a.peak.index)}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      <section className="panel">
        <div className="panel-head">
          <h2>{t('Lunch in all restaurants', 'Lunch i alla restauranger')}</h2>
          <span className="muted">{t('Five example restaurants', 'Fem exempelrestauranger')}</span>
        </div>
        {totals.elsewhere_covers > 0 && (
          <p className="result">
            {t(
              `${fmt(totals.elsewhere_covers)} guests need another place for lunch than usual.`,
              `${fmt(totals.elsewhere_covers)} gäster behöver äta lunch någon annanstans än vanligt.`,
            )}
          </p>
        )}
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>{t('Restaurant', 'Restaurang')}</th>
                <th>{t('Guests', 'Gäster')}</th>
                <th>{t('Normally', 'Normalt')}</th>
                <th>{t('What happens', 'Vad som händer')}</th>
              </tr>
            </thead>
            <tbody>
              {venues.map(v => {
                const { name: venue, headline } = venueText(v, lang);
                return (
                  <tr key={v.venue_id}>
                    <td>{venue}</td>
                    <td>{fmt(v.predicted_covers)}</td>
                    <td>{fmt(v.normal_covers)}</td>
                    <td>{headline}</td>
                  </tr>
                );
              })}
              <tr className="total">
                <td>{t('All five', 'Alla fem')}</td>
                <td>{fmt(totals.predicted_covers)}</td>
                <td>{fmt(totals.normal_covers)}</td>
                <td />
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
