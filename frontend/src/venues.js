// Names and advice for the example restaurants, in both languages.
const VENUES = {
  summit: [
    'High zone restaurant',
    'Restaurang i Högzon',
    'Reached by Gondolen or Kabinbanan',
    'Nås med Gondolen eller Kabinbanan',
  ],
  midmountain: [
    'Mid mountain restaurant',
    'Restaurang mitt i backen',
    'By VM8, VM6 and Hummelliften',
    'Vid VM8, VM6 och Hummelliften',
  ],
  village: ['Village restaurant', 'Restaurang i byn', 'Åre village', 'Åre by'],
  bjornen: ['Björnen café', 'Café i Björnen', 'By the slopes in Björnen', 'Vid backen i Björnen'],
  duved: ['Duved café', 'Café i Duved', 'Duved village', 'Duveds by'],
};

// The area each example restaurant is in. Björnen and Duved have no crowd forecast yet.
export const VENUE_ZONE = { summit: 'slopes', midmountain: 'slopes', village: 'village' };

export function venueText(v, lang = 'en') {
  const sv = lang === 'sv';
  const s = (en, swedish) => (sv ? swedish : en);
  const [en, svName, enPlace, svPlace] = VENUES[v.venue_id];
  const staff =
    v.plan_staff === v.normal_staff
      ? s(`Keep ${v.normal_staff} staff.`, `Behåll ${v.normal_staff} i personalen.`)
      : s(
          `Have ${v.plan_staff} staff instead of ${v.normal_staff}.`,
          `Ha ${v.plan_staff} i personalen i stället för ${v.normal_staff}.`,
        );
  const prepare = s(
    `Prepare ${v.plan_covers} lunches instead of ${v.normal_covers}.`,
    `Förbered ${v.plan_covers} luncher i stället för ${v.normal_covers}.`,
  );
  const plan = {
    seasonal: [s('Closed for the season', 'Stängt för säsongen')],
    close: [
      s('No lifts expected here', 'Inga liftar väntas gå hit'),
      s(
        `Stay closed, or open with a small team. ${v.normal_staff} staff can work elsewhere.`,
        `Håll stängt eller öppna med få i personalen. ${v.normal_staff} personer kan jobba på annat håll.`,
      ),
    ],
    reduce: [s('Fewer guests', 'Färre gäster'), `${prepare} ${staff}`],
    increase: [s('More guests', 'Fler gäster'), `${prepare} ${staff}`],
    steady: [
      s('A normal day', 'En vanlig dag'),
      s(
        `Prepare ${v.normal_covers} lunches with ${v.normal_staff} staff.`,
        `Förbered ${v.normal_covers} luncher med ${v.normal_staff} i personalen.`,
      ),
    ],
  }[v.action];
  const lines = plan.slice(1);
  if (v.unserved_covers) {
    lines.push(
      s(
        `${v.unserved_covers} more guests than there are seats. Offer takeaway or a longer lunch.`,
        `${v.unserved_covers} fler gäster än det finns platser. Erbjud avhämtning eller längre lunch.`,
      ),
    );
  }
  return { name: s(en, svName), place: s(enPlace, svPlace), headline: plan[0], lines };
}
