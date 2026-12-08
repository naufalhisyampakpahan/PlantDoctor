const CP=4180, UA=4180, LIMIT=61.5;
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
   sample:null,changedAt:-1,closed:false,stable:0,history:[],log:[]};
}
export const indicated=s=>s.actual+s.bias;
export const limit=LIMIT;
export function measure(s){return s.sample={t:s.t,actual:s.actual,shown:indicated(s)}}
export function pump(s){
 if(s.closed)return;
 s.mode=s.mode==="restricted"?"normal":s.mode==="normal"?"boost":"normal";s.changedAt=s.t;
 s.log.push(s.mode==="boost"?"Pompa: laju uji dinaikkan.":"Pompa: mode normal dipulihkan.");
}
export function swap(s){
 if(s.closed||!s.sample)return false;
 s.bias=0;s.stable=0;s.changedAt=s.t;s.log.push("Pemancar: modul uji diganti.");return true;
}
export function tick(s,dt){
 if(s.closed)return;
 s.t+=dt;s.flow+=(flowModes[s.mode]-s.flow)*(1-Math.exp(-dt/.85));
 s.actual+=(equilibrium(s.flow).hot-s.actual)*(1-Math.exp(-dt/2.1));
 const good=s.actual<=LIMIT&&indicated(s)<=LIMIT&&Math.abs(s.bias)<=.5;
 s.stable=good?s.stable+dt:0;
 if(!s.history.length||s.t-s.history[s.history.length-1].t>=.19){
  s.history.push({t:s.t,v:indicated(s)});
  if(s.history.length>125)s.history.shift();
 }
}
export function closeRound(s){
 if(s.stable<2 || !s.sample || s.sample.t<=s.changedAt || s.sample.actual>LIMIT || s.sample.shown>LIMIT || Math.abs(s.sample.actual-s.sample.shown)>.5 || s.mode!=="normal")return false;
 s.closed=true;return true;
}
