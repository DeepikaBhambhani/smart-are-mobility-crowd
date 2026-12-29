export default function HowWeCount({ t, lang, config, zone, zoneName, change }) {
  const { day_levels: levels, peak_hours: hours, holidays } = config;
  const locale = lang === 'sv' ? 'sv-SE' : 'en-GB';
  const format = date =>
    new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short' }).format(new Date(`${date}T12:00`));
  const percent = n => t(`${n}%`, `${n} %`);
  const range = (low, high) =>
    low === high ? percent(high) : t(`${low} to ${high}%`, `${low} till ${high} %`);
  const show = day => {
    change('date', day);
    window.scrollTo(0, 0);
  };
  return (
    <details className="panel" id="how">
      <summary>
        {t('How we count, and the busy weeks this winter', 'Så räknar vi, och vinterns toppar')}
      </summary>
      <h3>{t('Busy weeks', 'Veckor med mycket folk')}</h3>
      <p className="muted">
        {t(
          `Busiest hour each day in the area ${zoneName}, compared with a normal weekend day. Choose a week to see its busiest day.`,
          `Timmen med mest folk varje dag i området ${zoneName}, jämfört med en vanlig helg. Välj en vecka för att se dagen med mest folk.`,
        )}
      </p>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>{t('Dates', 'Datum')}</th>
              <th>{t('Why', 'Varför')}</th>
              <th>{t('How busy', 'Hur mycket folk')}</th>
            </tr>
          </thead>
          <tbody>
            {holidays.map(h => {
              const { low, high, busiest } = h.areas[zone.zone];
              return (
                <tr key={h.start}>
                  <td>
                    <button className="text-link" onClick={() => show(busiest)}>
                      {format(h.start)} {t('to', 'till')} {format(h.end)}
                    </button>
                  </td>
                  <td className="reason">{h[lang]}</td>
                  <td>{range(low, high)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div className="cards count-rules">
        <div>
          <h3>{t('The rules', 'Reglerna')}</h3>
          <p>
            {t(
              `A normal weekday counts as ${percent(levels.weekday)}, a weekend day as ${percent(levels.weekend)} and a big school holiday as ${percent(levels.holiday)}. Smaller holidays land in between.`,
              `En vanlig vardag räknas som ${percent(levels.weekday)}, en helgdag som ${percent(levels.weekend)} och ett stort skollov som ${percent(levels.holiday)}. Mindre lov hamnar däremellan.`,
            )}
          </p>
          <p>
            {t(
              `The busiest hours are ${hours.join(' and ')}, when people arrive for skiing and when they finish.`,
              `Mest folk är det klockan ${hours.join(' och ')}, när folk kommer för att åka och när de slutar.`,
            )}
          </p>
        </div>
        <div>
          <h3>{t('What is real', 'Det här är på riktigt')}</h3>
          <p>
            {t(
              'School and public holidays, lift status today from SkiStar, and the wind forecast from SMHI.',
              'Skollov och röda dagar, dagens liftstatus från SkiStar och vindprognosen från SMHI.',
            )}
          </p>
        </div>
        <div>
          <h3>{t('What we guess', 'Det här gissar vi')}</h3>
          <p>
            {t(
              'All percentages, the busiest hours, and which days people arrive or go home. We found no open visitor numbers for each day in Åre.',
              'Alla procenttal, vilka timmar det är mest folk och vilka dagar folk kommer eller åker hem. Vi hittade inga öppna besökssiffror per dag för Åre.',
            )}
          </p>
          <p>
            {t(
              'Events are not included. You can add them under More options.',
              'Evenemang är inte med. Du kan lägga till dem under Fler val.',
            )}
          </p>
        </div>
      </div>
    </details>
  );
}
