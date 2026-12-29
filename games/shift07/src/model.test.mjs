import {test} from "node:test";import assert from "node:assert/strict";
import {create,measure,pump,swap,tick,indicated,limit,handoverStatus,closeRound,equilibrium,interventionEvidence,measureFlow,flowSampleStatus} from "./model.mjs";
import {trendData,WINDOW_SECONDS,TEMP_MIN,TEMP_MAX} from "./trend.mjs";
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

test("trend uses recorded time and shows the independent probe, not the indicated temperature",()=>{
 const s=create("sensor");
 tick(s,.05);measure(s);tick(s,.05);
 const {start,end,points,probe}=trendData(s);
 assert.equal(start,0);
 assert.equal(end,WINDOW_SECONDS);
 assert.equal(points[0].x,.05/WINDOW_SECONDS);
 assert.equal(probe.x,points[0].x);
 assert.equal(probe.y,(TEMP_MAX-s.sample.actual)/(TEMP_MAX-TEMP_MIN));
 assert.notEqual(probe.y,points[0].y);
});

test("older probe leaves the graph without erasing the last recorded sample",()=>{
 const s=create();measure(s);wait(s,25);
 const trend=trendData(s);
 assert.equal(trend.end,s.t);
 assert.equal(trend.start,s.t-WINDOW_SECONDS);
 assert.equal(trend.probe,null);
 assert.equal(s.sample.t,0);
 assert(trend.points.every(({x})=>x>=0&&x<=1));
});

test("only an applied action updates the trend marker and before reading",()=>{
 const s=create("sensor");
 const before=indicated(s);
 assert.equal(trendData(s).action,null);
 assert.equal(swap(s),false);
 assert.equal(s.lastAction,null);
 wait(s,1);
 measure(s);
 assert.equal(s.lastAction,null);
 const t=s.t;
 assert(swap(s));
 assert.equal(s.lastAction.t,t);
 assert.equal(s.lastAction.before,before);
 assert.equal(indicated(s),60);
 assert.equal(trendData(s).action.x,t/WINDOW_SECONDS);
 wait(s,2);
 assert.equal(s.lastAction.before,before);
 pump(s);
 assert.equal(s.lastAction.t,s.t);
 assert.equal(s.lastAction.before,60);
});

test("action marker ages out without erasing the comparison; new shift starts empty",()=>{
 const s=create("flow");
 pump(s);
 assert.equal(trendData(s).action.x,0);
 wait(s,21);
 assert.equal(trendData(s).action,null);
 assert.equal(s.lastAction.t,0);
 assert.equal(create().lastAction,null);
});

test("paired intervention samples distinguish sensor correction from thermal recovery",()=>{
 for(const fault of ["flow","sensor"]){
  const s=create(fault);
  assert.equal(interventionEvidence(s),null);
  const before=measure(s);
  if(fault==="flow")pump(s);else assert(swap(s));
  assert.deepEqual(interventionEvidence(s),{before,after:null});
  wait(s,23);
  assert.deepEqual(interventionEvidence(s),{before,after:null},"a live panel trend is not a probe sample");
  const after=measure(s);
  assert.deepEqual(interventionEvidence(s),{before,after});
  if(fault==="flow"){assert(before.actual-after.actual>3);assert.equal(before.actual,before.shown);}
  else{assert.equal(before.actual,after.actual);assert(before.shown-before.actual>3);}
  assert.equal(after.actual,after.shown);
 }
});

test("a later action cannot reuse a stale sample as its baseline",()=>{
 const s=create();
 measure(s);pump(s);
 measure(s); // Same simulator tick cannot satisfy the fresh-sample gate.
 pump(s);
 assert.deepEqual(interventionEvidence(s),{before:null,after:null});
 wait(s,1);
 const fresh=measure(s);
 assert.deepEqual(interventionEvidence(s),{before:null,after:fresh});
 pump(s);
 assert.deepEqual(interventionEvidence(s),{before:fresh,after:null});
 assert.equal(interventionEvidence(create()),null);
});

test("no sample before action is represented as missing instead of inferred",()=>{
 const s=create();
 assert.equal(swap(s),false);
 assert.equal(interventionEvidence(s),null);
 pump(s);
 assert.deepEqual(interventionEvidence(s),{before:null,after:null});
});

test("local flow measurements distinguish identical dashboard starts",()=>{
 const a=create("flow"),b=create("sensor");
 assert.equal(flowSampleStatus(a),"missing");
 assert.equal(indicated(a),indicated(b));
 const aFlow=measureFlow(a),bFlow=measureFlow(b);
 assert.equal(aFlow.kgPerS,.94);assert.equal(bFlow.kgPerS,2);
 assert.equal(aFlow.mode,"restricted");assert.equal(bFlow.mode,"normal");
 assert.equal(aFlow.t,0);assert.equal(a.lastAction,null);assert.equal(a.changedAt,-1);
 assert.equal(flowSampleStatus(a),"recorded");
});
test("flow snapshot stays historical after pump change, even at the same time",()=>{
 const s=create();const recorded=measureFlow(s);
 pump(s);assert.equal(s.t,recorded.t);assert.equal(flowSampleStatus(s),"historical");
 wait(s,5);assert.equal(s.flowSample,recorded);
 assert.equal(recorded.kgPerS,.94);assert(s.flow>1.9);
 const fresh=measureFlow(s);assert.notEqual(fresh,recorded);
 assert.equal(fresh.kgPerS,s.flow);assert.equal(flowSampleStatus(s),"recorded");
 assert.equal(fresh.mode,"normal");
});
test("a transmitter change does not invalidate independent flow evidence",()=>{
 const s=create("sensor");measure(s);const f=measureFlow(s);assert(swap(s));
 assert.equal(flowSampleStatus(s),"recorded");assert.equal(s.flowSample,f);
 wait(s,3);measure(s);assert(closeRound(s));
 assert.equal(measureFlow(s),null);assert.equal(s.flowSample,f);
 assert.equal(flowSampleStatus(create()),"missing");
});
