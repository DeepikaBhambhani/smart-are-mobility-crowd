import React,{useEffect,useRef,useState} from 'react';
import {HourChart,Legend} from './shared.jsx';

// [English, Swedish]
const LIFT_TYPES={chairlift:['chairlift','stollift'],t_bar:['T-bar','ankarlift'],button:['button lift','knapplift'],funicular:['funicular','bergbana'],magic_carpet:['magic carpet','rullband'],cable_car:['cable car','kabinbana'],gondola:['gondola','gondol']};
// lift status or closure reason -> [style, English, Swedish]
const LIFT_STATES={open:['open','Running','I drift'],other:['forced','Closed in this scenario','Stängd i scenariot'],wind:['wind','Wind','Vind'],technical:['technical','Fault','Tekniskt fel'],not_in_season:['planned','Not in season','Inte i säsong'],outside_hours:['planned','Outside hours','Utanför öppettider']};
const ASSUMPTION_SV={village_uplift:'Ökad efterfrågan i byn per andel förlorad liftkapacitet',weekend_factor:'Efterfrågefaktor för helg',peak_week_factor:'Efterfrågefaktor för lovvecka',avg_spend_sek:'Genomsnittlig lunchnota per kuvert',food_cost_share:'Råvarukostnad som andel av notan',perishable_share:'Andel förberedd mat som går förlorad om den inte säljs',covers_per_staff:'Lunchkuvert per anställd',staff_shift_cost_sek:'Kostnad för ett lunchpass'};
const UNIT_SV={covers:'kuvert',share:'andel'};
const HEADLINES={seasonal:['Not in season','Inte i säsong'],close:['No lift access','Ingen liftförbindelse'],reduce:['Reduce preparation','Minska förberedelserna'],increase:['Prepare for more guests','Förbered för fler gäster'],steady:['Plan as normal','Planera som vanligt']};
const DAY_KINDS={weekday:['regular week','vanlig vecka'],weekend:['weekend','helg'],peak:['school-holiday week','lovvecka']};
const FLOW_DAYS={weekday:['weekday','vardag'],weekend:['weekend','helg'],holiday:['holiday','lov']};
const START={gust:0,closed:[],weather:'normal',event:0,extra:0,priority:'time',assumptions:{}};
const percent=x=>Math.round(x*100);

// Lift-status scenarios with the lunch forecast and zone flow. The server returns only what the account may see:
// every venue and zone for the municipality, the linked venues and their zones for a business.
export default function PeakPilot({user,lang,t,fmt,call}){
  const municipality=user.role==='municipality';
  const [config,setConfig]=useState(null),[inputs,setInputs]=useState(null),[result,setResult]=useState(null),[error,setError]=useState(null),[live,setLive]=useState(null),[liveBusy,setLiveBusy]=useState(false),[reported,setReported]=useState([]),[resets,setResets]=useState(0);
  const latest=useRef(0);
  useEffect(()=>{
    let on=true;
    call('/api/peakpilot/config').then(c=>{if(on){setConfig(c);setInputs({...START,date:c.default_date})}}).catch(e=>{if(on)setError(e)});
    return()=>{on=false};
  },[]);
  useEffect(()=>{
    if(!inputs)return;
    const id=++latest.current;
    const timer=setTimeout(()=>{
      call('/api/peakpilot/scenario',inputs).then(r=>{if(id===latest.current){setResult(r);setError(null)}}).catch(e=>{if(id===latest.current)setError(e)});
    },120);
    return()=>clearTimeout(timer);
  },[inputs]);
  const set=(k,value)=>setInputs(s=>({...s,[k]:value}));
  const join=xs=>xs.join(t(' and ',' och '));
  const title=municipality?t('Destination overview','Destinationsöversikt'):t('My venues','Mina verksamheter');
  const alert=error&&<div className="notice" role="alert">{t('PeakPilot could not complete the request.','PeakPilot kunde inte slutföra begäran.')}{error.detail?' '+error.detail:''}</div>;
  if(!config||!result)return <><div className="module-heading"><h1>{title}</h1></div>{alert||<p className="muted" role="status">{t('Loading…','Laddar…')}</p>}</>;

  async function loadLive(){
    setLiveBusy(true);
    try{
      const l=await call('/api/peakpilot/live',{refresh:municipality});
      setInputs(s=>({...s,date:l.date,gust:l.gust_ms,closed:l.closed}));
      setReported(l.closed);setLive(l);
    }catch(e){setError(e)}finally{setLiveBusy(false)}
  }
  function toggleLift(id){
    setReported(r=>r.filter(x=>x!==id));
    set('closed',inputs.closed.includes(id)?inputs.closed.filter(x=>x!==id):[...inputs.closed,id]);
  }
  const weekday=new Intl.DateTimeFormat(lang==='sv'?'sv-SE':'en-GB',{weekday:'long',timeZone:'UTC'}).format(new Date(result.date+'T12:00:00Z'));
  const dayLabel=(lang==='sv'?`${weekday[0].toUpperCase()+weekday.slice(1)}, ${DAY_KINDS[result.day.kind][1]}`:result.day.label)+(result.day.factor===1?'':t(` (demand ×${result.day.factor})`,` (efterfrågan ×${result.day.factor})`));
  let liveNote=null;
  if(live){
    const when=live.fetched_at.slice(0,16).replace('T',' ');
    liveNote=t(`Skistar reported ${live.summary.open_lifts} of ${live.summary.total_lifts} lifts open at ${when}. Lifts outside their season are not counted as disruptions.`,`Skistar rapporterade ${live.summary.open_lifts} av ${live.summary.total_lifts} liftar öppna ${when}. Liftar utanför sin säsong räknas inte som störningar.`);
    if(live.observed_gust_ms!=null)liveNote+=t(` Summit gusts were ${live.observed_gust_ms} m/s.`,` Vindbyarna på toppen var ${live.observed_gust_ms} m/s.`);
    if(live.wind_conflicts.length)liveNote+=t(` The wind slider is left at 0: the wind estimates would have stopped ${live.wind_conflicts.join(', ')}, which Skistar reported as running.`,` Vindreglaget står kvar på 0: vinduppskattningarna skulle ha stoppat ${live.wind_conflicts.join(', ')}, som Skistar rapporterade som i drift.`);
  }
  const {all,totals}=result;
  const tiles=[
    [`${all.lifts_open} ${t('of','av')} ${all.lifts_expected}`,t('Lifts running at lunch, of those scheduled for this date','Liftar i drift vid lunch, av dem som är planerade detta datum')],
    [fmt(totals.predicted_covers),t(`Lunch covers at ${municipality?'all':'your'} venues; ${fmt(totals.normal_covers)} on a day without disruption`,`Lunchkuvert på ${municipality?'alla':'dina'} verksamheter; ${fmt(totals.normal_covers)} en dag utan störningar`)],
    ...(municipality?[[`−${fmt(totals.covers_lost)} / +${fmt(totals.covers_gained)}`,t('Guests lost at slope venues / gained in the villages','Gäster som försvinner vid backen / tillkommer i byarna')]]:[]),
    [`${fmt(totals.value_sek)} SEK`,t('Estimated value of acting: less waste and staffing, more sales','Uppskattat värde av att agera: mindre svinn och bemanning, mer försäljning')],
  ];

  function venueCard(v){
    const direction=v.change_pct<0?'down':v.change_pct>0?'up':'flat';
    const badge=v.action==='seasonal'?t('No forecast','Ingen prognos'):direction==='flat'?t('No change','Ingen förändring'):`${direction==='down'?'▼':'▲'} ${Math.abs(v.change_pct)}%`;
    const tone={close:'down',reduce:'down',increase:'up'}[v.action]||'flat';
    const roster=v.plan_staff!==v.normal_staff?t(`Roster ${v.plan_staff} staff instead of ${v.normal_staff}.`,`Schemalägg ${v.plan_staff} anställda i stället för ${v.normal_staff}.`):t(`Keep the roster at ${v.normal_staff} staff.`,`Behåll schemat med ${v.normal_staff} anställda.`);
    const prepare=t(`Prepare about ${v.predicted_covers} covers instead of ${v.normal_covers}.`,`Förbered cirka ${v.predicted_covers} kuvert i stället för ${v.normal_covers}.`);
    const advice={
      seasonal:[t("No forecast: this venue's lifts are not scheduled to run.",'Ingen prognos: verksamhetens liftar är inte planerade att gå.')],
      close:[t('Expect no ski-in guests: plan to stay closed or run a skeleton service.','Räkna inte med några gäster från backen: planera för stängt eller minimal servering.'),t(`Hold back food preparation for about ${v.normal_covers} covers.`,`Avvakta med matförberedelser för cirka ${v.normal_covers} kuvert.`),t(`Release or reassign ${v.normal_staff} staff.`,`Frigör eller omplacera ${v.normal_staff} anställda.`)],
      reduce:[prepare,roster],
      increase:[prepare,roster],
      steady:[t(`Prepare about ${v.normal_covers} covers with ${v.normal_staff} staff.`,`Förbered cirka ${v.normal_covers} kuvert med ${v.normal_staff} anställda.`)],
    }[v.action];
    if(v.unserved_covers)advice.push(t(`About ${v.unserved_covers} more guests than you can seat: consider takeaway or a longer lunch service.`,`Cirka ${v.unserved_covers} fler gäster än ni har plats för: överväg takeaway eller längre lunchservering.`));
    const areas=join(v.catchment_areas),share=v.capacity_share;
    const why=v.kind==='slope'
      ?(share==null?t('The lifts that bring guests here are not scheduled to run on this date.','Liftarna som tar gästerna hit är inte planerade att gå detta datum.'):t(`${v.lifts_running} of ${v.lifts_expected} lifts that bring guests here are running (${percent(share)}% of their capacity).`,`${v.lifts_running} av ${v.lifts_expected} liftar som tar gästerna hit är i drift (${percent(share)} % av deras kapacitet).`))
      :(share<1?t(`${percent(1-share)}% of lift capacity in ${areas} is down, so more guests come off the mountain and eat in the village.`,`${percent(1-share)} % av liftkapaciteten i ${areas} är ur drift, så fler gäster lämnar fjället och äter i byn.`):t(`All scheduled lifts in ${areas} are running.`,`Alla planerade liftar i ${areas} är i drift.`));
    return <article className={'panel venue-card tone-'+tone} key={v.venue_id}>
      <h3>{lang==='sv'?v.name_sv:v.name}</h3>
      <p className="muted">{v.kind==='slope'?t('Slope-side','Vid backen'):t('Village','By')} · {lang==='sv'?v.location_sv:v.location}</p>
      <div className="venue-top"><strong>{fmt(v.predicted_covers)}</strong><span className={'badge tone-'+direction}>{badge}</span><span className="muted">{t(`covers expected, normally ${fmt(v.normal_covers)}`,`kuvert väntas, normalt ${fmt(v.normal_covers)}`)}</span></div>
      <p className="headline">{t(...HEADLINES[v.action])}</p>
      <ul>{advice.map(line=><li key={line}>{line}</li>)}</ul>
      <p className="muted">{why}</p>
      {v.value_sek?<p className="muted"><strong>{t(`Estimated value of adjusting: ${fmt(v.value_sek)} SEK`,`Uppskattat värde av att anpassa: ${fmt(v.value_sek)} SEK`)}</strong></p>:null}
    </article>;
  }

  function zoneCard(z){
    const peak=z.peak,change=z.normal_peak_visitors?(peak.visitors/z.normal_peak_visitors-1)*100:0;
    const direction=change<-0.05?'down':change>0.05?'up':'flat';
    const badge=direction==='flat'?t('No lift effect','Ingen lifteffekt'):`${direction==='down'?'▼':'▲'} ${Math.abs(change).toFixed(1)}%`;
    const name=lang==='sv'?z.name_sv:z.name,areas=join(z.lift_areas),share=z.lift_share;
    const seatAdvice=z.max_gap?t(`Short by up to ${fmt(z.max_gap)} seats per hour: ${z.extra_needed} more ${config.mobility.seats_per_departure}-seat ${z.extra_needed===1?'departure':'departures'} per hour would cover it.`,`Upp till ${fmt(z.max_gap)} platser saknas per timme: ytterligare ${z.extra_needed} ${z.extra_needed===1?'avgång':'avgångar'} per timme med ${config.mobility.seats_per_departure} platser skulle täcka det.`):t('Shuttle seats cover the modelled demand.','Pendelbussplatserna täcker den modellerade efterfrågan.');
    const link=z.link==='slope'?t(`Follows lift capacity in ${areas}: ${percent(share)}% is running.`,`Följer liftkapaciteten i ${areas}: ${percent(share)} % är i drift.`)
      :z.link==='village'?(share<1?t(`Gains visitors as lift capacity in ${areas} is lost: ${percent(1-share)}% is down.`,`Får fler besökare när liftkapacitet i ${areas} faller bort: ${percent(1-share)} % är ur drift.`):t(`Gains visitors when lift capacity in ${areas} is lost: none is down.`,`Får fler besökare om liftkapacitet i ${areas} faller bort: ingen är ur drift.`))
      :t('Not linked to lift status.','Inte kopplad till liftstatus.');
    return <article className={'panel venue-card tone-'+(z.max_gap||z.crowd_hours?'down':'flat')} key={z.zone}>
      <h3>{name}</h3>
      <div className="venue-top"><strong>{fmt(peak.visitors)}</strong><span className={'badge tone-'+direction}>{badge}</span><span className="muted">{t(`visitors per hour at the ${peak.hour} peak, ${fmt(z.normal_peak_visitors)} without lift effects`,`besökare per timme vid toppen kl. ${peak.hour}, ${fmt(z.normal_peak_visitors)} utan lifteffekter`)}</span></div>
      <Legend value={t('Visitors','Besökare')} limit={t(`Planning threshold (${fmt(z.capacity)} / h)`,`Planeringsgräns (${fmt(z.capacity)} / h)`)}/>
      <HourChart series={z.hours.map(h=>({hour:h.hour,value:h.visitors,limit:z.capacity,over:h.visitors>=z.capacity}))} label={t(`Visitors per hour in ${name}: peak ${peak.visitors} at ${peak.hour}, planning threshold ${z.capacity}`,`Besökare per timme i ${name}: topp ${peak.visitors} kl. ${peak.hour}, planeringsgräns ${z.capacity}`)}/>
      <p className="muted">{t(`${z.crowd_hours} of ${z.hours.length} hours at or above the threshold.`,`${z.crowd_hours} av ${z.hours.length} timmar vid eller över gränsen.`)}</p>
      <p className="headline">{seatAdvice}</p>
      <p>{t(`${fmt(peak.demand)} shuttle seats needed at the peak, ${fmt(z.seats)} available per hour.`,`${fmt(peak.demand)} pendelbussplatser behövs vid toppen, ${fmt(z.seats)} finns per timme.`)}</p>
      <p className="muted">{link}</p>
    </article>;
  }

  function liftButton(lift){
    const forced=inputs.closed.includes(lift.lift_id);
    const state=LIFT_STATES[lift.status==='open'?'open':lift.reason]||['forced','Closed','Stängd'];
    const kind=state[0];
    const label=kind==='forced'&&reported.includes(lift.lift_id)?t('Closed per Skistar','Stängd enligt Skistar'):t(state[1],state[2]);
    return <li key={lift.lift_id}><button type="button" className={'lift '+kind} aria-pressed={forced} disabled={kind==='planned'} aria-label={`${lift.code} ${lift.name}, ${t(...LIFT_TYPES[lift.lift_type])}: ${label}`} onClick={()=>toggleLift(lift.lift_id)}><b>{lift.code}</b><span>{lift.name}</span><span className="state">{label}</span></button></li>;
  }

  const flow=result.mobility,m=config.mobility;
  const stops=Object.entries(config.wind_stop_ms).map(([type,limit])=>`${t(...LIFT_TYPES[type])} ${limit==null?t('not affected','påverkas inte'):limit+' m/s'}`).join(', ');
  const exposure=Object.entries(config.wind_exposure).map(([area,share])=>`${area} ${percent(share)}%`).join(', ');
  return <>
    <div className="module-heading"><div><p className="eyebrow">PEAKPILOT · {t('SCENARIO MODEL','SCENARIOMODELL')}</p><h1>{title}</h1><p className="intro">{municipality?t('See where guests and visitors go across Åre when lifts stop.','Se vart gäster och besökare tar vägen i Åre när liftar stannar.'):t('See how lift stops change lunch demand at your venues and the crowd around them.','Se hur liftstopp påverkar lunchefterfrågan på dina verksamheter och trycket runt dem.')}</p></div></div>
    <div className="notice">{t('Prototype. Venues and zones are illustrative and demand effects are estimates, not measurements.','Prototyp. Verksamheter och zoner är illustrativa och efterfrågeeffekterna är uppskattningar, inte mätningar.')}</div>
    {alert}
    <section className="panel"><div className="panel-head"><h2>{t('Scenario','Scenario')}</h2><button className="lang" onClick={()=>{setInputs({...START,date:config.default_date});setReported([]);setLive(null);setResets(n=>n+1)}}>{t('Reset','Återställ')}</button></div>
      <div className="scenario-grid">
        <label className="field">{t('Lunch on','Lunch den')}<input type="date" value={inputs.date} min={config.season.start} max={config.season.end} onChange={e=>{if(e.target.value)set('date',e.target.value)}}/><span className="muted">{dayLabel}</span></label>
        <div><label className="field">{t('Summit wind gusts','Vindbyar på toppen')} <strong>{inputs.gust} m/s</strong><input type="range" min="0" max="35" step="1" value={inputs.gust} onChange={e=>set('gust',+e.target.value)}/></label>
          <div className="presets">{[[5,'Calm day','Lugn dag'],[20,'Strong wind','Hård vind'],[30,'Storm','Storm']].map(([g,en,sv])=><button type="button" className="lang" key={g} onClick={()=>set('gust',g)}>{t(en,sv)}</button>)}</div></div>
        <div className="field">{t('Lift status','Liftstatus')}
          <button type="button" className="primary" onClick={loadLive} disabled={liveBusy}>{municipality?t("Load today's status from Skistar",'Hämta dagens status från Skistar'):t('Load the latest status from Skistar','Hämta senaste status från Skistar')}</button>
          <button type="button" className="lang" onClick={()=>{set('closed',[]);setReported([])}}>{t('Reopen all lifts','Öppna alla liftar')}</button></div>
      </div>
      {liveNote&&<p className="muted" role="status">{liveNote}</p>}
    </section>
    <div className={'stats '+(tiles.length===4?'four':'')} aria-live="polite">{tiles.map(([value,label])=><div key={label}><strong>{value}</strong>{label}</div>)}</div>

    <h2>{t('Lunch plan by venue','Lunchplan per verksamhet')}</h2>
    {result.venues.length?<div className="cards">{result.venues.map(venueCard)}</div>:<p className="notice">{t('No venues are linked to this account yet.','Inga verksamheter är kopplade till det här kontot ännu.')}</p>}

    <h2 className="section-gap">{t('Visitor flow and shuttle seats','Besöksflöde och pendelbussplatser')}</h2>
    {flow.zones.length?<>
      <section className="panel"><div className="scenario-grid">
        <label className="field">{t('Weather','Väder')}<select value={inputs.weather} onChange={e=>set('weather',e.target.value)}><option value="normal">{t('Normal','Normalt')}</option><option value="snow">{t('Snowfall','Snöfall')}</option><option value="mild">{t('Mild','Milt')}</option></select></label>
        <label className="field">{t('Event uplift','Evenemangstillägg')} <strong>{inputs.event}%</strong><input type="range" min="0" max={m.max_event_pct} step="5" value={inputs.event} onChange={e=>set('event',+e.target.value)}/></label>
        <label className="field">{t('Extra shuttle departures / h','Extra pendelbussavgångar / h')} <strong>{inputs.extra}</strong><input type="range" min="0" max={m.max_extra_departures} step="1" value={inputs.extra} onChange={e=>set('extra',+e.target.value)}/></label>
      </div>
      <p className="muted">{t(`Day type from the date: ${FLOW_DAYS[flow.day][0]} (flow ×${m.day_pct[flow.day]/100}). Weather factor ×${m.weather_pct[flow.weather]/100}. The lift status at lunch is applied to every hour. Zone numbers are fictional.`,`Dagtyp utifrån datumet: ${FLOW_DAYS[flow.day][1]} (flöde ×${m.day_pct[flow.day]/100}). Väderfaktor ×${m.weather_pct[flow.weather]/100}. Liftstatus vid lunch används för alla timmar. Zonsiffrorna är fiktiva.`)}</p></section>
      <div className="cards">{flow.zones.map(zoneCard)}</div>
    </>:<p className="notice">{t('Your venues are not in a modelled visitor-flow zone.','Dina verksamheter ligger inte i någon modellerad besökszon.')}</p>}

    <section className="panel section-gap"><h2>{t('Lifts','Liftar')}</h2>
      <p className="muted">{t('Select a lift to take it out of service and see the plan change.','Välj en lift för att ta den ur drift och se hur planen ändras.')}</p>
      <div className="areas">{result.areas.map(area=><div key={area.key}><h3>{area.name}</h3><p className="muted">{area.lifts_expected?t(`${area.lifts_open} of ${area.lifts_expected} scheduled lifts running`,`${area.lifts_open} av ${area.lifts_expected} planerade liftar i drift`):t('No lifts scheduled on this date','Inga liftar planerade detta datum')}</p><ul>{area.lifts.map(liftButton)}</ul></div>)}</div>
    </section>

    <details className="panel"><summary>{t('Assumptions behind the numbers','Antaganden bakom siffrorna')}</summary>
      <p>{t("Lift names, types, opening hours and season dates come from Skistar's public pages. Everything below is an estimate that has not been checked against restaurant or operator data. Change a value to see how much the plan depends on it.",'Liftarnas namn, typer, öppettider och säsongsdatum kommer från Skistars publika sidor. Allt nedan är uppskattningar som inte har stämts av mot data från restauranger eller operatörer. Ändra ett värde för att se hur mycket planen beror på det.')}</p>
      <h3>{t('Demand and cost','Efterfrågan och kostnad')}</h3>
      <div className="assumptions">{config.assumptions.map(a=><React.Fragment key={a.name+resets}>
        <label htmlFor={'a-'+a.name}>{lang==='sv'?ASSUMPTION_SV[a.name]||a.label:a.label}</label>
        <input id={'a-'+a.name} type="number" min={a.min} max={a.max} step={a.step} defaultValue={inputs.assumptions[a.name]??a.value} onChange={e=>{if(e.target.value!==''&&e.target.validity.valid)set('assumptions',{...inputs.assumptions,[a.name]:+e.target.value})}}/>
        <span>{lang==='sv'?UNIT_SV[a.unit]||a.unit:a.unit}</span>
      </React.Fragment>)}</div>
      <button type="button" className="lang" onClick={()=>{set('assumptions',{});setResets(n=>n+1)}}>{t('Reset to defaults','Återställ standardvärden')}</button>
      <h3 className="section-gap">{t('Wind','Vind')}</h3>
      <p>{t(`A lift stops when the gust reaching it passes its limit: ${stops}. Share of the summit gust assumed to reach each area: ${exposure}.`,`En lift stannar när vindbyn som når den överskrider gränsen: ${stops}. Andel av toppens vindby som antas nå varje område: ${exposure}.`)}</p>
      <h3>{t('Visitor flow and shuttle seats','Besöksflöde och pendelbussplatser')}</h3>
      <p>{t(`Zone baselines, hourly profile, planning thresholds, seats and journey options are fictional. ${m.transit_share_pct}% of visitors are assumed to need a shuttle seat, and each extra departure adds ${m.seats_per_departure} seats per hour. The thresholds are not safety or capacity limits. The ski access area follows running lift capacity in Åre By and Högzon, and the village centre gains visitors by the village demand gain above.`,`Zonernas basnivåer, timprofil, planeringsgränser, platser och resealternativ är fiktiva. ${m.transit_share_pct} % av besökarna antas behöva en pendelbussplats, och varje extra avgång ger ${m.seats_per_departure} platser per timme. Gränserna är inte säkerhets- eller kapacitetsgränser. Skidområdets entré följer liftkapaciteten i drift i Åre By och Högzon, och bycentrum får fler besökare enligt byns efterfrågeökning ovan.`)}</p>
    </details>
  </>;
}
