import test from "node:test";
import assert from "node:assert/strict";
import { ports, routes, routePoints } from "./piping.mjs";
const minus=(a,b)=>a.map((x,i)=>x-b[i]);
const len=a=>Math.hypot(...a);
const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
test("Every flange mates once, with a straight run aligned to the nozzle axis",()=>{
 const used=new Map();
 for(const route of routes){
  const p=routePoints(route);
  for(const [name,face,join] of [[route.from,p[0],p[1]],[route.to,p.at(-1),p.at(-2)]]){
   if(!name)continue;
   const {out,bore,rim}=ports[name], delta=minus(join,face);
   assert.equal(len(out),1);
   assert(len(delta)>.27,name+" needs enough straight run for flange and elbow");
   assert(Math.abs(dot(out,delta)-len(delta))<1e-8,name+" approach is skewed");
   assert(rim>bore+.035);
   used.set(name,(used.get(name)||0)+1);
  }
  for(let i=1;i<p.length-1;i++){
   assert(Math.abs(dot(minus(p[i],p[i-1]),minus(p[i+1],p[i])))<1e-8,route.id+" has a non-orthogonal elbow");
  }
 }
 for(const name of Object.keys(ports))assert.equal(used.get(name),1,name);
 assert.deepEqual(ports.pumpSuction.out,[1,0,0]);
 assert.deepEqual(ports.pumpDischarge.out,[0,1,0]);
});
test("Different circuit spools have physical clearance before rounding",()=>{
 const sample=route=>{
  const p=routePoints(route);
  return p.slice(1).flatMap((b,i)=>{
   const a=p[i],steps=Math.ceil(len(minus(b,a))/.035);
   return Array.from({length:steps+1},(_,j)=>a.map((x,k)=>x+(b[k]-x)*j/steps));
  });
 };
 const points=routes.map(sample);
 for(let i=0;i<routes.length;i++)for(let j=i+1;j<routes.length;j++){
  for(const a of points[i])for(const b of points[j])assert(len(minus(a,b))>.245,routes[i].id+" crosses "+routes[j].id);
 }
});
