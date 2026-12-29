import React,{useEffect,useState} from 'react';
import {publicDemo} from './Auth.jsx';
import {defaults,plan} from './demo.js';
import data from '../../data/demo.json';
import {HourChart,Legend} from './shared.jsx';

// The visitor view: travel demand against shuttle seats for one area, optionally scaled by today's lift status.
export default function Mobility({lang,t,fmt,call}){
  const [scenario,setScenario]=useState(defaults),[server,setServer]=useState(null),[status,setStatus]=useState(''),[question,setQuestion]=useState(''),[reply,setReply]=useState(null),[busy,setBusy]=useState(false),[effect,setEffect]=useState(null);
  useEffect(()=>{
    if(publicDemo)return;
    let on=true;
    call('/api/mobility-crowd/lift-effect').then(e=>{if(on)setEffect(e)}).catch(()=>{if(on)setEffect({error:true})});
    return()=>{on=false};
  },[]);
  const key=JSON.stringify(scenario);
  const result=server?.key===key?server.result:plan(scenario,effect?.factors);
  const zone=data.zones.find(z=>z.id===scenario.zone);
  const change=(k,value)=>{setScenario(s=>({...s,[k]:value}));setServer(null);setStatus('');setReply(null)};
  const options=xs=>xs.map(([v,en,sv])=><option key={v} value={v}>{t(en,sv)}</option>);
  const select=(k,label,opts)=><label className="field">{label}<select value={scenario[k]} onChange={e=>change(k,e.target.value)}>{options(opts)}</select></label>;
  const range=(k,label,max,step=1)=><label className="field">{label} <strong>{scenario[k]}{k==='event'?'%':''}</strong><input type="range" min="0" max={max} step={step} value={scenario[k]} onChange={e=>change(k,+e.target.value)}/></label>;
  async function calculate(){
    setStatus('loading');
    try{const r=await call('/api/mobility-crowd/plan',scenario);setServer({key,result:r});setStatus('done')}catch{setStatus('error')}
  }
  async function ask(e){
    e.preventDefault();setReply(null);setBusy(true);
    try{
      if(publicDemo)setReply({mode:'demo',answer:t('Compare the example routes and adjust shuttle departures until the estimated seat gap decreases. These are fictional planning assumptions.','Jämför exempelresorna och justera pendelbussavgångar tills det uppskattade platsgapet minskar. Antagandena är fiktiva.')});
      else setReply(await call('/api/chat',{message:question,domain:'mobility',language:lang}));
    }catch{setReply({mode:'error',answer:t('Assistant unavailable. Check backend configuration.','Assistenten är otillgänglig. Kontrollera backendkonfigurationen.')})}finally{setBusy(false)}
  }
  const today=scenario.lifts==='today';
  let liftNote=null;
  if(today&&effect?.error)liftNote=t('Lift status is unavailable, so normal operations are shown.','Liftstatus är inte tillgänglig, så normal drift visas.');
  else if(today&&effect){
    const when=effect.fetched_at.slice(0,16).replace('T',' '),areas=effect.areas.join(t(' and ',' och ')),share=Math.round(effect.share*100),factor=Math.round(result.lift_factor*100)/100;
    liftNote=t(`Skistar status fetched ${when}: ${share}% of the scheduled lift capacity in ${areas} is running. Visitor flow in this area is multiplied by ${factor}.`,`Skistars status hämtad ${when}: ${share} % av den planerade liftkapaciteten i ${areas} är i drift. Besöksflödet i området multipliceras med ${factor}.`);
  }
  const metrics=[
    [fmt(result.peak.demand),t('Peak seat demand / h','Platsbehov vid topp / h')],
    [fmt(result.peak.seats),t('Available seats / h','Tillgängliga platser / h')],
    [fmt(result.max_gap),t('Largest seat gap / h','Största platsgap / h')],
  ];
  const series=result.hours.map(h=>({hour:h.hour,value:h.demand,limit:h.seats,over:h.demand>h.seats}));
  return <>
    <div className="module-heading"><div><p className="eyebrow">{zone[lang]} · {t('SCENARIO MODEL','SCENARIOMODELL')}</p><h1>{t('Smart Mobility','Smart mobilitet')}</h1><p className="intro">{t('Explore the relationship between travel demand and available transport capacity.','Undersök sambandet mellan reseefterfrågan och tillgänglig transportkapacitet.')}</p></div></div>
    <div className="notice">{t('Synthetic scenario — not live traffic, timetable or crowd-safety data.','Syntetiskt scenario – inte liveuppgifter om trafik, tidtabeller eller säkerhet.')}</div>
    <section className="panel"><div className="panel-head"><h2>{t('Scenario settings','Scenarioinställningar')}</h2><button className="lang" onClick={()=>{setScenario(defaults);setServer(null);setStatus('')}}>{t('Reset','Återställ')}</button></div>
      <div className="scenario-grid">
        {select('zone',t('Area','Område'),data.zones.map(z=>[z.id,z.en,z.sv]))}
        {select('day',t('Day type','Dagtyp'),[['weekday','Weekday','Vardag'],['weekend','Weekend','Helg'],['holiday','Holiday','Lov']])}
        {select('weather',t('Weather assumption','Väderantagande'),[['normal','Normal','Normalt'],['snow','Snow','Snö'],['mild','Mild','Milt']])}
        {range('event',t('Event demand uplift','Evenemangstillägg'),100,10)}
        {range('extra',t('Extra shuttle departures / h','Extra pendelbussavgångar / h'),10)}
        {!publicDemo&&select('lifts',t('Lift status','Liftstatus'),[['normal','Normal operations','Normal drift'],['today','Latest status from Skistar','Senaste status från Skistar']])}
      </div>
      {liftNote&&<p className="muted" role="status">{liftNote}</p>}
      {!publicDemo&&<div className="run-row"><button className="primary" onClick={calculate} disabled={status==='loading'}>{status==='loading'?t('Calculating…','Beräknar…'):t('Calculate on server','Beräkna på servern')}</button><span className="muted" role="status">{status==='error'?t('Server unavailable; showing local scenario.','Servern är otillgänglig; visar lokalt scenario.'):server?.key===key?t('Server calculation displayed','Serverberäkning visas'):t('Local interactive preview','Lokal interaktiv förhandsvisning')}</span></div>}
    </section>
    <div className="stats">{metrics.map(([val,label])=><div key={label}><strong>{val}</strong>{label}</div>)}</div>
    <section className="panel"><div className="panel-head"><h2>{t('Hourly transport capacity','Transportkapacitet per timme')}</h2><span className="muted">{t('People / hour','Personer / timme')}</span></div>
      <Legend value={t('Demand','Efterfrågan')} limit={t('Seats','Platser')}/>
      <HourChart series={series} label={t('Hourly demand and seats chart','Diagram över efterfrågan och platser')}/>
      <div className="table-wrap"><table><thead><tr><th>{t('Hour','Timme')}</th><th>{t('Seat demand','Platsbehov')}</th><th>{t('Seats','Platser')}</th><th>{t('Seat gap','Platsgap')}</th></tr></thead><tbody>{result.hours.map(h=><tr key={h.hour}><td>{h.hour}</td><td>{fmt(h.demand)}</td><td>{fmt(h.seats)}</td><td><span className={'risk '+(h.gap>0?'high':'ok')}>{fmt(h.gap)}</span></td></tr>)}</tbody></table></div>
    </section>
    <section className="panel"><h2>{t('Planning insights','Planeringsinsikter')}</h2>
      <p className="result">{result.max_gap?t('The scenario has a peak seat gap of '+fmt(result.max_gap)+'. In this model, '+result.extra_needed+' more 45-seat departures per hour would cover that gap. Validate availability and feasibility with transport operators.','Scenariot har ett största platsgap på '+fmt(result.max_gap)+'. I modellen täcker ytterligare '+result.extra_needed+' avgångar med 45 platser per timme gapet. Verifiera genomförbarheten med trafikoperatörerna.'):t('Illustrative seat capacity covers modeled hourly demand. This is not a service guarantee.','Illustrativ platskapacitet täcker den modellerade efterfrågan per timme. Detta är inte en servicegaranti.')}</p>
      <h3>{t('Illustrative journey comparison','Illustrativ resejämförelse')}</h3>
      {select('priority',t('Rank by','Rangordna efter'),[['time','Time','Tid'],['cost','Cost','Kostnad'],['carbon','Emissions','Utsläpp']])}
      <div className="table-wrap"><table><thead><tr><th>{t('Mode','Färdsätt')}</th><th>{t('Minutes','Minuter')}</th><th>SEK</th><th>kg CO₂</th></tr></thead><tbody>{result.routes.map(r=><tr key={r.id}><td>{r[lang]}</td><td>{r.minutes}</td><td>{r.sek}</td><td>{r.co2}</td></tr>)}</tbody></table></div>
      <p className="muted">{t('Fictional journey, costs and emissions; not actual routes or fares.','Fiktiv resa, kostnader och utsläpp; inte verkliga rutter eller priser.')}</p>
    </section>
    <section className="panel"><h2>{t('Planning assistant','Planeringsassistent')}</h2>
      <form onSubmit={ask}><label className="field">{t('Your question','Din fråga')}<textarea value={question} onChange={e=>setQuestion(e.target.value)} maxLength={2000} required placeholder={t('How can I explore seat capacity?','Hur kan jag undersöka platskapaciteten?')}/></label><button className="primary" disabled={busy||!question.trim()}>{busy?t('Working…','Arbetar…'):t('Ask assistant','Fråga assistenten')}</button></form>
      {reply&&<div className="result" role="status"><strong>{reply.mode.toUpperCase()}</strong><p>{reply.answer}</p></div>}
      <p className="muted">{t('Rule-based by default. Never enter personal data.','Regelbaserad som standard. Ange aldrig personuppgifter.')}</p>
    </section>
  </>;
}
