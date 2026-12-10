import {test} from "node:test";import assert from "node:assert/strict";
import {create,measure,pump,swap,tick,indicated,limit,handoverStatus,closeRound,equilibrium} from "./model.mjs";
function wait(s,seconds=15){for(let i=0;i<seconds*20;i++)tick(s,.05);}
test("same starting indication, different true temperature",()=>{
 const a=create("flow"),b=create("sensor");assert(Math.abs(indicated(a)-indicated(b))<1e-9);assert(measure(a).actual>63);assert.equal(measure(b).actual,60);
});
test("pump repair does not teleport the thermal state; verified normal flow can hand off",()=>{
 const s=create();measure(s);const before=s.actual;pump(s);assert.equal(s.actual,before);wait(s);assert(s.actual<limit);
 assert.equal(closeRound(s),false);measure(s);assert.equal(closeRound(s),true);
});
test("sensor replacement is ineffective for low flow; pump test does not clear sensor bias",()=>{
 const a=create();measure(a);swap(a);wait(a);assert(a.actual>limit);assert.equal(closeRound(a),false);
 const b=create("sensor");pump(b);wait(b);measure(b);assert.equal(closeRound(b),false);
 pump(b);wait(b);assert(swap(b));wait(b,3);measure(b);assert.equal(closeRound(b),true);
});
test("equal hot and cold duties",()=>{for(const f of [.94,2,2.45]){
 const {hot,cold,w}=equilibrium(f);assert(Math.abs(2*4180*(80-hot)-w)<1e-6);assert(Math.abs(f*4180*(cold-20)-w)<1e-6);
}});
test("test-mode cooling cannot count toward a normal-mode handover",()=>{
 const s=create("sensor");
 measure(s);assert(swap(s));pump(s);wait(s);
 assert(s.flow>2.4);
 pump(s);tick(s,.05);assert(s.flow>2.4);
 measure(s);assert.equal(handoverStatus(s),"flow");assert.equal(closeRound(s),false);
 wait(s,5);
 assert.equal(closeRound(s),false,"a probe sampled while the flow was settling is stale");
 measure(s);assert.equal(closeRound(s),true);
});
test("an intervention restarts verification even before the flow changes",()=>{
 const s=create("sensor");
 assert.equal(handoverStatus(s),"sensor");
 measure(s);assert(swap(s));wait(s,3);measure(s);
 assert.equal(handoverStatus(s),"ready");
 pump(s);assert.equal(handoverStatus(s),"test-mode");
 pump(s);assert.equal(s.flow,2);
 tick(s,.05);measure(s);
 assert.equal(handoverStatus(s),"settling");
 assert.equal(closeRound(s),false);
 wait(s,3);assert.equal(handoverStatus(s),"ready");
 assert(closeRound(s));assert.equal(handoverStatus(s),"closed");
});
test("stability uses consecutive simulation seconds at each frame cadence",()=>{
 const patterns=[[1/120],[1/60],[1/30],[.05,.011,.029,.003],[0,.048,.006]];
 for(const pattern of patterns){
  const s=create("sensor");
  measure(s);assert(swap(s));
  let elapsed=0,i=0;
  function advanceTo(target){
   while(elapsed<target-1e-10){
    const dt=Math.min(pattern[i++%pattern.length],target-elapsed);
    tick(s,dt);elapsed+=dt;
   }
  }
  advanceTo(1.99);measure(s);
  assert.equal(handoverStatus(s),"settling",`cadence ${pattern}`);
  assert.equal(closeRound(s),false);
  advanceTo(2.06);
  assert.equal(handoverStatus(s),"ready",`cadence ${pattern}`);
  assert(closeRound(s));
  const finishedAt=s.t;
  tick(s,.05);assert.equal(s.t,finishedAt);
 }
});
