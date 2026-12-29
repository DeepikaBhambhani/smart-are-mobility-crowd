import React,{useEffect,useState} from 'react';
import {createRoot} from 'react-dom/client';
import AuthGate,{publicDemo} from './Auth.jsx';
import {defaults,plan} from './demo.js';
import data from '../../data/demo.json';
import './style.css';
const api=(import.meta.env.VITE_API_BASE_URL||'').replace(/\/$/,'');
function App({user,onLogout,initialLang='en',onSessionExpired}){
 const [lang,setLang]=useState(initialLang),[page,setPage]=useState('mobility'),[scenario,setScenario]=useState(defaults),[server,setServer]=useState(null),[status,setStatus]=useState(''),[question,setQuestion]=useState(''),[reply,setReply]=useState(null),[busy,setBusy]=useState(false);
 const t=(en,sv)=>lang==='sv'?sv:en;
 useEffect(()=>{document.documentElement.lang=lang},[lang]);
 const result=server?.key===JSON.stringify(scenario)?server.result:plan(scenario);
 const zone=data.zones.find(z=>z.id===scenario.zone);
 const change=(key,value)=>{setScenario(s=>({...s,[key]:value}));setServer(null);setStatus('');setReply(null)};
 const fmt=n=>new Intl.NumberFormat(lang==='sv'?'sv-SE':'en-SE').format(n);
 const options=(xs)=>xs.map(([v,en,sv])=><option key={v} value={v}>{t(en,sv)}</option>);
 const select=(key,label,opts)=><label className="field">{label}<select value={scenario[key]} onChange={e=>change(key,e.target.value)}>{options(opts)}</select></label>;
 const range=(key,label,max,step=1)=><label className="field">{label} <strong>{scenario[key]}{key==='event'?'%':''}</strong><input type="range" min="0" max={max} step={step} value={scenario[key]} onChange={e=>change(key,+e.target.value)}/></label>;
 async function post(path,body){
   const r=await fetch(api+path,{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
   if(r.status===401){onSessionExpired?.();throw Error('expired')}
   if(!r.ok)throw Error('request');
   return r.json();
 }
 async function calculate(){
   const key=JSON.stringify(scenario);setStatus('loading');
   try{const r=await post('/api/mobility-crowd/plan',scenario);setServer({key,result:r});setStatus('done')}catch{setStatus('error')}
 }
 async function ask(e){
   e.preventDefault();setReply(null);setBusy(true);
   try{
    if(publicDemo)setReply({mode:'demo',answer:page==='mobility'?t('Compare the example routes and adjust shuttle departures until the estimated seat gap decreases. These are fictional planning assumptions.', 'Jämför exempelresorna och justera pendelbussavgångar tills det uppskattade platsgapet minskar. Antagandena är fiktiva.'):t('Compare simulated hourly flows and explore lower-demand windows. The planning threshold is not a verified safety limit.', 'Jämför simulerade besöksflöden och undersök lugnare tidsfönster. Planeringsgränsen är inte en verifierad säkerhetsgräns.')});
    else setReply(await post('/api/chat',{message:question,domain:page,language:lang}));
   }catch{setReply({mode:'error',answer:t('Assistant unavailable. Check backend configuration.','Assistenten är otillgänglig. Kontrollera backendkonfigurationen.')})}finally{setBusy(false)}
 }
 const switchPage=p=>{setPage(p);setQuestion('');setReply(null)};
 const mobility=page==='mobility';
 const metrics=mobility?[
   [fmt(result.peak.demand),t('Peak seat demand / h','Platsbehov vid topp / h')],
   [fmt(result.peak.seats),t('Available seats / h','Tillgängliga platser / h')],
   [fmt(result.max_gap),t('Largest seat gap / h','Största platsgap / h')]
 ]:[
   [fmt(result.peak.visitors),t('Peak visitors / h','Besökare vid topp / h')],
   [result.peak.hour,t('Peak time','Topptid')],
   [result.crowd_hours,t('Hours at/above threshold','Timmar vid/över gräns')]
 ];
 const maximum=Math.max(1,...result.hours.flatMap(h=>mobility?[h.demand,h.seats]:[h.visitors,result.capacity]));
 const series=result.hours.map(h=>({hour:h.hour,value:mobility?h.demand:h.visitors,limit:mobility?h.seats:result.capacity}));
 return <><header><div className="shell top"><div className="brand"><span className="logo">Å</span><span>Smart Åre<small>{t('Mobility & crowd planning','Mobilitet & besöksplanering')}</small></span></div><div className="top-right">{user&&<><span className="account-name" title={user.username}>{user.username}</span><button className="lang" onClick={onLogout}>{t('Sign out','Logga ut')}</button></>}<span className="demo-tag"><i/>{t('Simulation','Simulering')}</span><button className="lang" onClick={()=>setLang(lang==='en'?'sv':'en')} aria-label="Change language">{lang==='en'?'SV':'EN'}</button></div></div></header>
 <div className="shell layout"><aside><div className="side-label">{t('PLANNING WORKSPACE','PLANERINGSYTA')}</div><nav aria-label={t('Modules','Moduler')}><button className={mobility?'active':''} onClick={()=>switchPage('mobility')}><span>↔</span>{t('Smart Mobility','Smart mobilitet')}</button><button className={!mobility?'active':''} onClick={()=>switchPage('crowd')}><span>◉</span>{t('Crowd Planning','Besöksplanering')}</button></nav><div className="side-note">{t('Independent demonstration. Fictional data only; no live information or operational safety guidance.','Oberoende demonstration. Endast fiktiva data; inga liveuppgifter eller operativa säkerhetsråd.')}</div></aside>
 <main><div className="module-heading"><div><p className="eyebrow">{zone[lang]} · {t('SCENARIO MODEL','SCENARIOMODELL')}</p><h1>{mobility?t('Smart Mobility','Smart mobilitet'):t('Crowd Planning','Besöksplanering')}</h1><p className="intro">{mobility?t('Explore the relationship between travel demand and available transport capacity.','Undersök sambandet mellan reseefterfrågan och tillgänglig transportkapacitet.'):t('Explore hourly visitor flows and identify periods of higher simulated demand.','Undersök besöksflöden per timme och hitta perioder med högre simulerad efterfrågan.')}</p></div></div>
 <div className="notice">{t('Synthetic scenario — not live sensor, traffic, timetable or crowd-safety data.','Syntetiskt scenario – inte liveuppgifter från sensorer, trafik, tidtabeller eller säkerhetsdata.')}</div>
 <section className="panel"><div className="panel-head"><h2>{t('Scenario settings','Scenarioinställningar')}</h2><button className="lang" onClick={()=>{setScenario(defaults);setServer(null);setStatus('')}}>{t('Reset','Återställ')}</button></div><div className="scenario-grid">
 {select('zone',t('Area','Område'),data.zones.map(z=>[z.id,z.en,z.sv]))}
 {select('day',t('Day type','Dagtyp'),[['weekday','Weekday','Vardag'],['weekend','Weekend','Helg'],['holiday','Holiday','Lov']])}
 {select('weather',t('Weather assumption','Väderantagande'),[['normal','Normal','Normalt'],['snow','Snow','Snö'],['mild','Mild','Milt']])}
 {range('event',t('Event demand uplift','Evenemangstillägg'),100,10)}
 {mobility&&range('extra',t('Extra shuttle departures / h','Extra pendelbussavgångar / h'),10)}
 </div>{!publicDemo&&<div className="run-row"><button className="primary" onClick={calculate} disabled={status==='loading'}>{status==='loading'?t('Calculating…','Beräknar…'):t('Calculate on server','Beräkna på servern')}</button><span className="muted" role="status">{status==='error'?t('Server unavailable; showing local scenario.','Servern är otillgänglig; visar lokalt scenario.'):server?.key===JSON.stringify(scenario)?t('Server calculation displayed','Serverberäkning visas'):t('Local interactive preview','Lokal interaktiv förhandsvisning')}</span></div>}</section>
 <div className="stats">{metrics.map(([val,label])=><div key={label}><strong>{val}</strong>{label}</div>)}</div>
 <section className="panel"><div className="panel-head"><h2>{mobility?t('Hourly transport capacity','Transportkapacitet per timme'):t('Hourly visitor flow','Besöksflöde per timme')}</h2><span className="muted">{t('People / hour','Personer / timme')}</span></div>
 <div className="legend"><span><i className="legend-demand"/>{mobility?t('Demand','Efterfrågan'):t('Visitors','Besökare')}</span><span><i className="legend-limit"/>{mobility?t('Seats','Platser'):t('Planning threshold','Planeringsgräns')}</span></div>
 <div className="hour-chart" role="img" aria-label={mobility?t('Hourly demand and seats chart','Diagram över efterfrågan och platser'):t('Hourly visitors and threshold chart','Diagram över besökare och planeringsgräns')}>{series.map(h=><div className="hour-col" key={h.hour}><div className="hour-bars"><div title={String(h.value)} className={'demand-bar '+(h.value>h.limit?'exceeds':'')} style={{height:100*h.value/maximum+'%'}}/><div title={String(h.limit)} className="limit-bar" style={{height:100*h.limit/maximum+'%'}}/></div><span>{h.hour.slice(0,2)}</span></div>)}</div>
 <div className="table-wrap"><table><thead><tr><th>{t('Hour','Timme')}</th><th>{mobility?t('Seat demand','Platsbehov'):t('Visitors','Besökare')}</th><th>{mobility?t('Seats','Platser'):t('Threshold','Gräns')}</th><th>{mobility?t('Seat gap','Platsgap'):t('Utilization','Belastning')}</th></tr></thead><tbody>{result.hours.map(h=><tr key={h.hour}><td>{h.hour}</td><td>{fmt(mobility?h.demand:h.visitors)}</td><td>{fmt(mobility?h.seats:result.capacity)}</td><td><span className={'risk '+((mobility?h.gap>0:h.visitors>=result.capacity)?'high':'ok')}>{mobility?fmt(h.gap):h.utilization+'%'}</span></td></tr>)}</tbody></table></div></section>
 <section className="panel"><h2>{t('Planning insights','Planeringsinsikter')}</h2>{mobility?<p className="result">{result.max_gap? t('The scenario has a peak seat gap of '+fmt(result.max_gap)+'. In this model, '+result.extra_needed+' more 45-seat departures per hour would cover that gap. Validate availability and feasibility with transport operators.','Scenariot har ett största platsgap på '+fmt(result.max_gap)+'. I modellen täcker ytterligare '+result.extra_needed+' avgångar med 45 platser per timme gapet. Verifiera genomförbarheten med trafikoperatörerna.'):t('Illustrative seat capacity covers modeled hourly demand. This is not a service guarantee.','Illustrativ platskapacitet täcker den modellerade efterfrågan per timme. Detta är inte en servicegaranti.')}</p>:<p className="result">{t('Peak modeled flow is '+fmt(result.peak.visitors)+' people/hour at '+result.peak.hour+'. Compare other time windows and demand assumptions. The threshold is fictional, not a safety limit.','Högsta modellerade flöde är '+fmt(result.peak.visitors)+' personer/timme kl. '+result.peak.hour+'. Jämför andra tidsfönster och antaganden. Gränsen är fiktiv, inte en säkerhetsgräns.')}</p>}
 {mobility&&<><h3>{t('Illustrative journey comparison','Illustrativ resejämförelse')}</h3>{select('priority',t('Rank by','Rangordna efter'),[['time','Time','Tid'],['cost','Cost','Kostnad'],['carbon','Emissions','Utsläpp']])}<div className="table-wrap"><table><thead><tr><th>{t('Mode','Färdsätt')}</th><th>{t('Minutes','Minuter')}</th><th>SEK</th><th>kg CO₂</th></tr></thead><tbody>{result.routes.map(r=><tr key={r.id}><td>{r[lang]}</td><td>{r.minutes}</td><td>{r.sek}</td><td>{r.co2}</td></tr>)}</tbody></table></div><p className="muted">{t('Fictional journey, costs and emissions; not actual routes or fares.','Fiktiv resa, kostnader och utsläpp; inte verkliga rutter eller priser.')}</p></>}
 </section><section className="panel"><h2>{t('Planning assistant','Planeringsassistent')}</h2><form onSubmit={ask}><label className="field">{t('Your question','Din fråga')}<textarea value={question} onChange={e=>setQuestion(e.target.value)} maxLength={2000} required placeholder={mobility?t('How can I explore seat capacity?','Hur kan jag undersöka platskapaciteten?'):t('How can I explore a peak period?','Hur kan jag undersöka en topp­period?')}/></label><button className="primary" disabled={busy||!question.trim()}>{busy?t('Working…','Arbetar…'):t('Ask assistant','Fråga assistenten')}</button></form>{reply&&<div className="result" role="status"><strong>{reply.mode.toUpperCase()}</strong><p>{reply.answer}</p></div>}<p className="muted">{t('Rule-based by default. Never enter personal data.','Regelbaserad som standard. Ange aldrig personuppgifter.')}</p></section>
 <footer>Smart Åre · Mobility & Crowd v1.0 · {t('Independent prototype','Oberoende prototyp')}</footer></main></div></>
}
createRoot(document.getElementById('root')).render(<AuthGate>{(user,logout,lang,expired)=><App user={user} onLogout={logout} initialLang={lang} onSessionExpired={expired}/>}</AuthGate>);
