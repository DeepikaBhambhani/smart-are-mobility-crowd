import data from '../../data/demo.json' with {type:'json'};
// Integer arithmetic shared with the Python service. All data is simulated.
export const defaults={zone:'station',day:'weekend',weather:'normal',event:20,extra:1,priority:'time'};
export function plan(s){
  const zone=data.zones.find(z=>z.id===s.zone);
  if(!zone)throw Error('Unknown zone');
  const day={weekday:80,weekend:100,holiday:130}[s.day];
  const weather={normal:100,snow:115,mild:90}[s.weather];
  const seats=zone.seats+s.extra*45;
  const hours=data.hours.map((hour,i)=>{
    const visitors=Math.round(zone.base*data.profile[i]*day*weather*(100+s.event)/100000000);
    const demand=Math.ceil(visitors*45/100);
    return {hour,visitors,demand,seats,gap:Math.max(0,demand-seats),utilization:Math.round(visitors*100/zone.capacity)};
  });
  const peak=hours.reduce((a,b)=>a.visitors>=b.visitors?a:b);
  const routes=[...data.routes].sort((a,b)=>a[{time:'minutes',cost:'sek',carbon:'co2'}[s.priority]]-b[{time:'minutes',cost:'sek',carbon:'co2'}[s.priority]]);
  return {zone:zone.id,capacity:zone.capacity,peak, hours, routes, max_gap:Math.max(...hours.map(h=>h.gap)),extra_needed:Math.ceil(Math.max(...hours.map(h=>h.gap))/45),crowd_hours:hours.filter(h=>h.visitors>=zone.capacity).length};
}
