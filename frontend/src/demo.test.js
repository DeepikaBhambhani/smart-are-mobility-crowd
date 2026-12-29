import test from 'node:test';
import assert from 'node:assert/strict';
import {defaults,plan} from './demo.js';
test('baseline scenario is deterministic',()=>{
 const r=plan(defaults);
 assert.equal(r.hours.length,10);
 assert.equal(r.peak.visitors,480);
 assert.equal(r.peak.demand,216);
 assert.equal(r.peak.seats,225);
 assert.equal(r.max_gap,0);
 assert.equal(r.crowd_hours,2);
});
test('demand uplift increases flow',()=>{
 const low=plan({...defaults,event:0});
 const high=plan({...defaults,event:100});
 assert.ok(high.peak.visitors>low.peak.visitors);
});
test('more shuttle departures reduces seat gap',()=>{
 const a=plan({...defaults,event:100,extra:0});
 const b=plan({...defaults,event:100,extra:3});
 assert.ok(a.max_gap>b.max_gap);
 assert.equal(a.extra_needed,4);
});
test('route ranking',()=>{
 assert.equal(plan({...defaults,priority:'time'}).routes[0].id,'taxi');
 assert.equal(plan({...defaults,priority:'cost'}).routes[0].id,'walk');
 assert.equal(plan({...defaults,priority:'carbon'}).routes[0].id,'walk');
});
test('peak and hours consistent across zones',()=>{
 for(const zone of ['station','village','slopes']){
  const r=plan({...defaults,zone,day:'holiday',weather:'snow',event:100});
  assert.equal(r.peak.visitors,Math.max(...r.hours.map(h=>h.visitors)));
  assert.equal(r.crowd_hours,r.hours.filter(h=>h.visitors>=r.capacity).length);
  assert.ok(r.hours.every(h=>h.gap>=0));
 }
});
test('latest lift status scales the zone flow',()=>{
 const factors={station:1,village:1.375,slopes:0.5};
 const normal=plan({...defaults,zone:'slopes'});
 const today=plan({...defaults,zone:'slopes',lifts:'today'},factors);
 assert.equal(today.peak.visitors,Math.floor(normal.peak.visitors*0.5+0.5));
 assert.equal(today.normal_peak_visitors,normal.peak.visitors);
 assert.ok(plan({...defaults,zone:'village',lifts:'today'},factors).peak.visitors>plan({...defaults,zone:'village'}).peak.visitors);
 assert.deepEqual(plan({...defaults,lifts:'today'}).hours,plan(defaults).hours);
});
