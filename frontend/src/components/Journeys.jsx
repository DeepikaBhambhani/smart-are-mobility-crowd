import Select from './Select.jsx';

export default function Journeys({ t, fmt, lang, inputs, change, scenario }) {
  return (
    <section className="panel">
      <h2>{t('Ways to travel', 'Sätt att resa')}</h2>
      <Select
        label={t('Sort by', 'Sortera efter')}
        value={inputs.priority}
        onChange={v => change('priority', v)}
        options={[
          ['time', t('Time', 'Tid')],
          ['cost', t('Price', 'Pris')],
          ['carbon', t('Emissions', 'Utsläpp')],
        ]}
      />
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>{t('Transport', 'Färdsätt')}</th>
              <th>{t('Minutes', 'Minuter')}</th>
              <th>{t('Price, SEK', 'Pris, kr')}</th>
              <th>CO₂, kg</th>
            </tr>
          </thead>
          <tbody>
            {scenario.mobility.routes.map(r => (
              <tr key={r.id}>
                <td>{r[lang]}</td>
                <td>{r.minutes}</td>
                <td>{r.sek}</td>
                <td>{fmt(r.co2)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
