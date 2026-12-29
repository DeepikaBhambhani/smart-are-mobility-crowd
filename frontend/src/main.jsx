import React,{useEffect,useState} from 'react';
import {createRoot} from 'react-dom/client';
import AuthGate from './Auth.jsx';
import {request} from './api.js';
import Mobility from './Mobility.jsx';
import PeakPilot from './PeakPilot.jsx';
import './style.css';

const ROLES={visitor:['Visitor','Besökare'],business:['Business','Företag'],municipality:['Municipality','Kommun']};

// Visitors get Smart Mobility. Business and municipality accounts also get PeakPilot, which the server scopes to
// what the account may see; hiding the page here is a convenience, not the access control.
function App({user,onLogout,initialLang='en',onSessionExpired}){
  const role=user?.role||'visitor';
  const planner=role==='business'||role==='municipality';
  const [lang,setLang]=useState(initialLang),[page,setPage]=useState(planner?'peakpilot':'mobility');
  const t=(en,sv)=>lang==='sv'?sv:en;
  useEffect(()=>{document.documentElement.lang=lang},[lang]);
  const fmt=n=>new Intl.NumberFormat(lang==='sv'?'sv-SE':'en-SE').format(n);
  async function call(path,body){
    try{return await request(path,body)}catch(e){if(e.status===401)onSessionExpired?.();throw e}
  }
  const shared={lang,t,fmt,call};
  const peakpilotLabel=role==='municipality'?t('Destination overview','Destinationsöversikt'):t('My venues','Mina verksamheter');
  return <>
    <header><div className="shell top">
      <div className="brand"><span className="logo">Å</span><span>Smart Åre<small>{t('Mobility & high-season planning','Mobilitet & högsäsongsplanering')}</small></span></div>
      <div className="top-right">
        {user&&<><span className="account-name" title={user.username}>{user.username}</span><span className="demo-tag">{t(...ROLES[role])}</span><button className="lang" onClick={onLogout}>{t('Sign out','Logga ut')}</button></>}
        <span className="demo-tag"><i/>{t('Simulation','Simulering')}</span>
        <button className="lang" onClick={()=>setLang(lang==='en'?'sv':'en')} aria-label="Change language">{lang==='en'?'SV':'EN'}</button>
      </div>
    </div></header>
    <div className="shell layout">
      <aside>
        <div className="side-label">{t('PLANNING WORKSPACE','PLANERINGSYTA')}</div>
        <nav aria-label={t('Modules','Moduler')}>
          {planner&&<button className={page==='peakpilot'?'active':''} onClick={()=>setPage('peakpilot')}><span>▲</span>{peakpilotLabel}</button>}
          <button className={page==='mobility'?'active':''} onClick={()=>setPage('mobility')}><span>↔</span>{t('Smart Mobility','Smart mobilitet')}</button>
        </nav>
        <div className="side-note">{t('Independent demonstration. Venues, zones and demand effects are fictional or estimated; no operational safety guidance.','Oberoende demonstration. Verksamheter, zoner och efterfrågeeffekter är fiktiva eller uppskattade; inga operativa säkerhetsråd.')}</div>
      </aside>
      <main>
        {planner&&page==='peakpilot'?<PeakPilot user={user} {...shared}/>:<Mobility {...shared}/>}
        <footer>Smart Åre · Mobility & PeakPilot · {t('Independent prototype','Oberoende prototyp')}</footer>
      </main>
    </div>
  </>;
}
createRoot(document.getElementById('root')).render(<AuthGate>{(user,logout,lang,expired)=><App user={user} onLogout={logout} initialLang={lang} onSessionExpired={expired}/>}</AuthGate>);
