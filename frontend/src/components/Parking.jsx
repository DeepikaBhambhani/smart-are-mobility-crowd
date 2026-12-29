import { SOURCES, hasTimetable, parkingAdvice } from '../parking.js';

export default function Parking({ t, lang, role, scenario }) {
  const { headline, action } = parkingAdvice(scenario, role, lang);
  const facts = [
    [
      t('Free parking', 'Gratis parkering'),
      [
        t(
          'Duved, Tegefjäll, Ullådalen and Rödkullen. In Rödkullen you must register in the Aimo app.',
          'Duved, Tegefjäll, Ullådalen och Rödkullen. I Rödkullen måste du registrera dig i Aimo-appen.',
        ),
        t(
          'Other SkiStar car parks cost 25 kr an hour between 09:00 and 16:00.',
          'Andra parkeringar hos SkiStar kostar 25 kr i timmen mellan 09:00 och 16:00.',
        ),
      ],
    ],
    ...(hasTimetable(scenario.date)
      ? [
          [
            t('Ski bus to the lifts', 'Skidbuss till liftarna'),
            [
              t(
                'Bus 702 leaves Duved station at 07:20, then every half hour from 08:05 to 16:35. It takes 25 minutes to Kabinbanan.',
                'Buss 702 går från Duveds station 07:20, sedan varje halvtimme från 08:05 till 16:35. Det tar 25 minuter till Kabinbanan.',
              ),
              t('Free with a valid SkiPass.', 'Gratis med giltigt SkiPass.'),
            ],
          ],
          [
            t('Last bus back', 'Sista bussen tillbaka'),
            [
              t(
                'From Kabinbanan to Tegefjäll and Duved at 17:00, and to Rödkullen at 16:50.',
                'Från Kabinbanan till Tegefjäll och Duved 17:00, och till Rödkullen 16:50.',
              ),
              t(
                'Evening bus 704 to Tegefjäll and Duved leaves Åre Resecentrum at 17:48, 18:33, 19:48, 20:33 and 21:18.',
                'Kvällsbuss 704 till Tegefjäll och Duved går från Åre Resecentrum 17:48, 18:33, 19:48, 20:33 och 21:18.',
              ),
            ],
          ],
        ]
      : [
          [
            t('Ski bus', 'Skidbuss'),
            [
              t(
                'We only have bus times up to 13 March. See SkiStar for later dates.',
                'Vi har bara busstider till och med 13 mars. Se SkiStar för senare datum.',
              ),
            ],
          ],
        ]),
  ];
  return (
    <section className="panel" id="parking">
      <h2>{t('Parking and roads', 'Parkering och vägar')}</h2>
      <h3>{headline}</h3>
      <p className="intro parking-action">{action}</p>
      {scenario.day.travel && (
        <p className="result">
          {t(
            'Many people arrive or go home this day. Expect more traffic on the E14 and more people at the station.',
            'Många kommer eller åker hem den här dagen. Räkna med mer trafik på E14 och mer folk på stationen.',
          )}
        </p>
      )}
      <div className="cards facts">
        {facts.map(([title, lines]) => (
          <div key={title}>
            <h3>{title}</h3>
            {lines.map(line => (
              <p key={line}>{line}</p>
            ))}
          </div>
        ))}
      </div>
      <p className="muted">
        {t(
          'When parking fills up is our estimate. Rules and bus times are from ',
          'När parkeringen blir full är vår uppskattning. Regler och busstider kommer från ',
        )}
        <a href={SOURCES.parking}>{t('SkiStar parking', 'SkiStar parkering')}</a>
        {t(' and ', ' och ')}
        <a href={SOURCES.bus}>{t('SkiStar ski bus', 'SkiStar skidbuss')}</a>.
      </p>
    </section>
  );
}
