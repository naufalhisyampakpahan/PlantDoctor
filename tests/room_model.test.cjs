"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const M=require("../tools/room/model.js");

const cycle=(s,secs)=>{for(let i=0;i<secs*5;i++)M.step(s);};
test("flow test recovers cooling only in the low-flow simulation",()=>{
 const low=M.create("HX-11"), resistance=M.create("HX-12");
 M.record(low,"pompa");M.record(resistance,"exchanger");
 for (const s of [low,resistance]) {M.setTest(s,true);cycle(s,8);M.record(s,"pompa");}
 assert(low.temp<62);
 assert(resistance.temp>65);
 assert.match(M.review(low).result,/mendukung gangguan aliran/);
 assert.match(M.review(resistance).result,/Fouling masuk akal/);
});
test("reference measurement exposes sensor bias even as true temperature falls",()=>{
 const s=M.create("HX-13");
 M.setTest(s,true);cycle(s,8);const p=M.record(s,"exchanger");
 assert(Math.abs(p.outlet-p.ref-6.2)<.02);
 assert.match(M.review(s).result,/referensi berbeda/);
});
test("test off returns toward baseline and handoff without evidence abstains",()=>{
 const s=M.create("HX-11"), base=s.temp;
 assert.match(M.review(s).result,/belum memisahkan/);
 M.setTest(s,true);cycle(s,10);assert(s.temp<base-3);
 M.setTest(s,false);cycle(s,18);assert(Math.abs(s.temp-base)<0.01);
 s.finished=true;
 const t=s.t;M.step(s);M.setTest(s,true);assert.equal(s.t,t);assert.equal(s.mode,"normal");
 assert.equal(M.record(s,"exchanger"),null);
});
test("counterflow equilibrium conserves energy",()=>{
 for(const flow of [.96,2,2.45]){
  const q=M.equilibrium(flow,4180);
  assert(Math.abs(2*4180*(80-q.hot)-flow*4180*(q.cold-20))<1e-6);
 }
});
