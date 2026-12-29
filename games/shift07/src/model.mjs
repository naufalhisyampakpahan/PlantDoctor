const CP=4180, UA=4180, LIMIT=61.5;
const STABLE_SECONDS=2, FLOW_TOLERANCE=.05; // kg/s; teaching-model gate
const flowModes={restricted:.94,normal:2,boost:2.45};
export function equilibrium(flow){
 const hot=2*CP,cold=flow*CP,min=Math.min(hot,cold),ratio=min/Math.max(hot,cold),n=UA/min;
 const e=Math.exp(-n*(1-ratio)),eff=Math.abs(1-ratio)<1e-8?n/(1+n):(1-e)/(1-ratio*e);
 const w=eff*min*60;
 return {hot:80-w/hot,cold:20+w/cold,w};
}
export function create(fault="flow"){
 if(fault!=="flow"&&fault!=="sensor")throw new RangeError("Unknown case");
 const mode=fault==="flow"?"restricted":"normal",flow=flowModes[mode],actual=equilibrium(flow).hot;
 return {fault,t:0,mode,flow,actual,bias:fault==="sensor"?equilibrium(.94).hot-actual:0,
   sample:null,flowSample:null,flowRevision:0,lastAction:null,changedAt:-1,closed:false,stable:0,stableSince:null,history:[],log:[]};
}
export const indicated=s=>s.actual+s.bias;
export const limit=LIMIT;
const flowReady=s=>Math.abs(s.flow-flowModes.normal)<=FLOW_TOLERANCE;
const tempReady=s=>s.actual<=LIMIT&&indicated(s)<=LIMIT;
const sensorsAgree=s=>Math.abs(s.bias)<=.5;
export function measure(s){return s.sample={t:s.t,actual:s.actual,shown:indicated(s)}}
// A local flowmeter records one observation, never a live dashboard feed.
export function measureFlow(s){
 if(s.closed)return null;
 return s.flowSample={t:s.t,kgPerS:s.flow,mode:s.mode,revision:s.flowRevision};
}
export function flowSampleStatus(s){
 if(!s.flowSample)return "missing";
 return s.flowSample.revision===s.flowRevision?"recorded":"historical";
}
function resetStability(s){s.stable=0;s.stableSince=null;}
// Snapshot an independent sample only if there was no intervening action.
export function interventionEvidence(s){
 const action=s.lastAction;
 if(!action)return null;
 return {before:action.probeBefore,after:s.sample?.t>action.t?s.sample:null};
}
function recordAction(s,label){
 const probeBefore=s.sample?.t>s.changedAt?{...s.sample}:null;
 s.lastAction={t:s.t,label,before:indicated(s),probeBefore};
 s.changedAt=s.t;
 resetStability(s);
}
export function pump(s){
 if(s.closed)return;
 s.mode=s.mode==="restricted"?"normal":s.mode==="normal"?"boost":"normal";
 s.flowRevision++;
 const label=s.mode==="boost"?"Pompa ke mode uji":"Pompa ke mode normal";
 recordAction(s,label);s.log.push(label+".");
}
export function swap(s){
 if(s.closed||!s.sample)return false;
 recordAction(s,"Modul pemancar diganti");s.bias=0;s.log.push("Pemancar: modul uji diganti.");return true;
}
export function tick(s,dt){
 if(s.closed)return;
 s.t+=dt;s.flow+=(flowModes[s.mode]-s.flow)*(1-Math.exp(-dt/.85));
 s.actual+=(equilibrium(s.flow).hot-s.actual)*(1-Math.exp(-dt/2.1));
 const good=s.mode==="normal"&&flowReady(s)&&tempReady(s)&&sensorsAgree(s);
 if(good){s.stableSince??=s.t;s.stable=s.t-s.stableSince;}
 else resetStability(s);
 if(!s.history.length||s.t-s.history[s.history.length-1].t>=.19){
  s.history.push({t:s.t,v:indicated(s)});
  if(s.history.length>125)s.history.shift();
 }
}
export function handoverStatus(s){
 if(s.closed)return "closed";
 if(s.mode==="boost")return "test-mode";
 if(!flowReady(s)||s.mode!=="normal")return "flow";
 if(!sensorsAgree(s))return "sensor";
 if(!tempReady(s))return "temperature";
 if(s.stable<STABLE_SECONDS)return "settling";
 if(!s.sample||s.sample.t<s.stableSince||s.sample.t<=s.changedAt)return "probe";
 return "ready";
}
export function closeRound(s){
 if(handoverStatus(s)!=="ready")return false;
 s.closed=true;return true;
}
