import React from 'react';
import { Range, Select } from './Fields.jsx';

export default function WhatIf({ t, scenario, change, reset, signedIn, status, fromServer, calculate }) {
  return (
    <section className="panel">
      <div className="panel-head">
        <h2>{t('What if?', 'Vad händer om?')}</h2>
        <button className="quiet" onClick={reset}>{t('Reset', 'Återställ')}</button>
      </div>
      <div className="fields">
        <Select label={t('Weather', 'Väder')} value={scenario.weather} onChange={v => change('weather', v)} options={[
          ['normal', t('Normal', 'Normalt')], ['snow', t('Fresh snow', 'Nysnö')], ['mild', t('Mild', 'Milt')],
        ]} />
        <Range label={t('Extra visitors from an event', 'Fler besökare vid evenemang')} unit={t('%', ' %')} max={100} step={10} value={scenario.event} onChange={v => change('event', v)} />
      </div>
      {signedIn && (
        <div className="run">
          <button className="secondary" onClick={calculate} disabled={status === 'loading'}>
            {status === 'loading' ? t('Calculating', 'Beräknar') : t('Calculate on server', 'Beräkna på servern')}
          </button>
          <span className="muted" role="status">
            {status === 'error' ? t('Server unavailable, showing the local result', 'Servern är otillgänglig, visar lokalt resultat')
              : fromServer ? t('Showing the server result', 'Visar serverns resultat') : ''}
          </span>
        </div>
      )}
    </section>
  );
}
