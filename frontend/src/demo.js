import data from '../../data/demo.json' with {type:'json'};
// Integer arithmetic shared with the Python service (peakpilot/mobility.py). All data is simulated.
export const defaults={zone:'station',day:'weekend',weather:'normal',event:20,extra:1,priority:'time',lifts:'normal'};
// liftFactors: zone id -> flow multiplier from the latest lift status; only used when s.lifts is 'today'.
export function plan(s,liftFactors){
  const zone=data.zones.find(z=>z.id===s.zone);
  if(!zone)throw Error('Unknown zone');
  const day={weekday:80,weekend:100,holiday:130}[s.day];
  const weather={normal:100,snow:115,mild:90}[s.weather];
  const seats=zone.seats+s.extra*45;
  const factor=s.lifts==='today'?(liftFactors?.[s.zone]??1):1;
  const hours=data.hours.map((hour,i)=>{
    const normal=Math.round(zone.base*data.profile[i]*day*weather*(100+s.event)/100000000);
    const visitors=factor===1?normal:Math.floor(normal*factor+0.5);
    const demand=Math.ceil(visitors*45/100);
    return {hour,visitors,normal_visitors:normal,demand,seats,gap:Math.max(0,demand-seats),utilization:Math.round(visitors*100/zone.capacity)};
  });
  const peak=hours.reduce((a,b)=>a.visitors>=b.visitors?a:b);
  const routes=[...data.routes].sort((a,b)=>a[{time:'minutes',cost:'sek',carbon:'co2'}[s.priority]]-b[{time:'minutes',cost:'sek',carbon:'co2'}[s.priority]]);
  return {zone:zone.id,capacity:zone.capacity,seats,peak,normal_peak_visitors:Math.max(...hours.map(h=>h.normal_visitors)),hours,routes,max_gap:Math.max(...hours.map(h=>h.gap)),extra_needed:Math.ceil(Math.max(...hours.map(h=>h.gap))/45),crowd_hours:hours.filter(h=>h.visitors>=zone.capacity).length,lifts:s.lifts??'normal',lift_factor:factor};
}
