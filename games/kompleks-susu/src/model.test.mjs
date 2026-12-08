import test from "node:test";import assert from "node:assert/strict";
import {create,probe,hold,pump,swap,conditionFeed,tick,indicated,closeRound,handoverBlock,equilibrium,limit,toggleRoute,toggleRate,holdCapacity,slowRate} from "./model.mjs";
const wait=(s,n=17)=>{for(let i=0;i<n*20;i++)tick(s,.05)};
const take=(s,port="outlet")=>{probe(s,port);return hold(s);};
test("three faults share the same first panel indication, not true causes",()=>{
 const a=create("flow"),b=create("sensor"),c=create("feed");
 assert(Math.abs(indicated(a)-indicated(b))<1e-9);assert(Math.abs(indicated(a)-indicated(c))<1e-9);
 assert.equal(take(b).actual,60);assert(a.flow<c.flow&&a.feed<c.feed);
});
test("bad intervention doesn't fix the flow case",()=>{
 const s=create();swap(s);wait(s);take(s);assert(s.actual>limit);assert(!closeRound(s));
 pump(s);wait(s);assert(!closeRound(s));take(s);assert(closeRound(s));assert.equal(s.service,2);
});
test("a wrong port cannot certify outlet and sensor work is specific",()=>{
 const s=create("sensor");swap(s);wait(s);take(s,"return");assert(!closeRound(s));take(s);assert(closeRound(s));
});
test("feed fault requires feed conditioning; temperature reacts gradually",()=>{
 const s=create("feed");swap(s);wait(s);take(s);assert(!closeRound(s));
 const old=s.actual;conditionFeed(s);assert.equal(s.actual,old);wait(s);take(s);assert(closeRound(s));
});
test("counterflow energy conservation and conserved instructional tank transfer",()=>{
 for(const f of [.94,2,2.45]){const q=equilibrium(f,85);assert(Math.abs(2*4180*(85-q.hot)-q.w)<1e-6);assert(Math.abs(f*4180*(q.cold-20)-q.w)<1e-6);}
 const s=create();wait(s);assert(Math.abs((78-s.feedLevel)*.42-(s.productLevel-39))<1e-6);
});
test("HOLD stores the live value after waiting at the port",()=>{
 const s=create("flow");pump(s);const early=probe(s,"outlet");wait(s);const h=hold(s);
 assert(h.actual<limit);assert(early.actual>limit);assert(h.t>early.t);
});
test("service event timestamp aligns with trend time; clipped old marks stay out",async()=>{
 const {windowFor,chartPoint,eventMarks}=await import("./trends.mjs");
 const s=create();wait(s,4);pump(s);wait(s,7);
 const window=windowFor(s.history), marks=eventMarks(s.events,window);
 assert.equal(marks.length,1);
 assert.equal(marks[0].t,s.changedAt);
 assert.equal(marks[0].x,chartPoint(s.changedAt,0,window,"temp")[0]);
 assert.equal(eventMarks(s.events,{start:s.changedAt+.01,end:s.t}).length,0);
 assert.ok(s.history.every(p=>Number.isFinite(p.feedLevel)&&Number.isFinite(p.productLevel)));
});


test("handover does not reveal hidden cause and rejects an explicit test setting",()=>{
 const a=create("flow"),b=create("feed");
 for(let i=0;i<100;i++){tick(a,.05);tick(b,.05);}
 assert.equal(handoverBlock(a),"outlet-window");
 assert.equal(handoverBlock(b),"outlet-window");
 pump(b);assert.equal(handoverBlock(b),"test-mode");
});

test("diversion preserves mass and does not classify tank contents by a faulty display",()=>{
 const a=create("flow");toggleRoute(a);wait(a,2);
 assert(Math.abs(a.lots.diverted-4)<1e-6);assert.equal(a.productLevel,39);
 toggleRoute(a);wait(a,2);assert(Math.abs(a.lots.rejected-4)<1e-6);
 assert(Math.abs(a.moved-8)<1e-6);
 const b=create("sensor");wait(b,2);assert.equal(b.lots.rejected,0);
 assert(Math.abs(b.lots.accepted-4)<1e-6);assert(indicated(b)>limit);
});
test("full hold tank blocks transfer without spilling into TK-02",()=>{
 const s=create();toggleRoute(s);wait(s,75);
 assert.equal(s.lots.diverted,holdCapacity);assert.equal(s.lots.rejected,0);assert(s.blocked);
 toggleRoute(s);wait(s,2);assert(!s.blocked);assert(s.lots.rejected>0);
});
test("slowing trades throughput for cooling and doesn't count as normal handover",()=>{
 const s=create();toggleRate(s);wait(s,10);
 assert(Math.abs(s.moved-slowRate*10)<1e-6);assert(s.actual<create().actual);
 assert.equal(handoverBlock(s),"reduced");
 toggleRate(s);pump(s);wait(s);take(s);toggleRoute(s);
 assert.equal(handoverBlock(s),"holding");toggleRoute(s);assert(closeRound(s));
});
