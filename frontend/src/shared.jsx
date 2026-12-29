import React from 'react';

// Paired hourly bars: a value against its limit. series: [{hour, value, limit, over}].
export function HourChart({series,label}){
  const maximum=Math.max(1,...series.flatMap(h=>[h.value,h.limit]));
  return <div className="hour-chart" role="img" aria-label={label}>{series.map(h=>
    <div className="hour-col" key={h.hour}>
      <div className="hour-bars">
        <div title={String(h.value)} className={'demand-bar '+(h.over?'exceeds':'')} style={{height:100*h.value/maximum+'%'}}/>
        <div title={String(h.limit)} className="limit-bar" style={{height:100*h.limit/maximum+'%'}}/>
      </div>
      <span>{h.hour.slice(0,2)}</span>
    </div>)}</div>;
}

export function Legend({value,limit}){
  return <div className="legend"><span><i className="legend-demand"/>{value}</span><span><i className="legend-limit"/>{limit}</span></div>;
}
