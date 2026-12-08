import {test} from "node:test";import assert from "node:assert/strict";
import {create,measure,pump,swap,tick,indicated,limit,closeRound,equilibrium} from "./model.mjs";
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
