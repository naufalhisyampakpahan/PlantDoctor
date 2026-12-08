const CP=4180, UA=4180, LIMIT=61.5;
const flowModes={restricted:.94,normal:2,boost:2.45};
export const nominalRate=2, slowRate=1.8, holdCapacity=80;
const feedCapacity=4800, productCapacity=feedCapacity/.42;
export function equilibrium(flow,hotIn=80,rate=nominalRate){
 const hot=rate*CP,cold=flow*CP,min=Math.min(hot,cold),ratio=min/Math.max(hot,cold),n=UA/min;
 const e=Math.exp(-n*(1-ratio)),eff=Math.abs(1-ratio)<1e-8?n/(1+n):(1-e)/(1-ratio*e);
 const w=eff*min*(hotIn-20);
 return {hot:hotIn-w/hot,cold:20+w/cold,w};
}
const highRead=equilibrium(.94).hot;
const highFeed=(highRead-20)/(1-(80-equilibrium(2).hot)/60)+20;
export const faults=["flow","sensor","feed"];
export function create(fault="flow"){
 if(faults.indexOf(fault)<0)throw new RangeError("Unknown case");
 const mode=fault==="flow"?"restricted":"normal",flow=flowModes[mode],feed=fault==="feed"?highFeed:80;
 const actual=equilibrium(flow,feed).hot;
 return {fault,t:0,mode,flow,actual,feed,feedSet:feed,bias:fault==="sensor"?highRead-actual:0,
 held:null,scan:null,changedAt:-1,closed:false,stable:0,history:[],log:[],events:[],
 feedLevel:78, productLevel:39, holdLevel:0, service:0, offSpec:0,
 rate:nominalRate, route:"product", lots:{accepted:0, rejected:0, diverted:0}, blocked:false, moved:0 };
}
export const indicated=s=>s.actual+s.bias;
export const limit=LIMIT;
export const probeValue=(s,port)=>port==="outlet"?s.actual:equilibrium(s.flow,s.feed,s.rate).cold;
export function probe(s,port){
 if(port!=="outlet"&&port!=="return")return null;
 s.scan={port,t:s.t,actual:probeValue(s,port),shown:indicated(s)};
 return s.scan;
}
export function hold(s){if(!s.scan||s.closed)return null;s.held={...probe(s,s.scan.port)};return s.held;}
function changed(s,text){s.changedAt=s.t;s.stable=0;s.service++;s.log.push(text);s.events.push({t:s.t,text});}
export function pump(s){
 if(s.closed)return;
 s.mode=s.mode==="restricted"?"normal":s.mode==="normal"?"boost":"normal";
 changed(s,s.mode==="boost"?"P-04: uji aliran dinaikkan.":"P-04: mode normal dipulihkan.");
}
export function swap(s){
 if(s.closed)return false;s.bias=0;changed(s,"TT-04: modul referensi dipasang.");return true;
}
export function conditionFeed(s){
 if(s.closed)return false;
 s.feedSet=80;changed(s,"TK-01: kondisi umpan nominal dipulihkan.");return true;
}
export function toggleRate(s){
 if(s.closed)return;
 s.rate=s.rate===nominalRate?slowRate:nominalRate;
 changed(s,"FC-01: laju umpan "+(s.rate===nominalRate?"nominal.":"diturunkan."));
}
export function toggleRoute(s){
 if(s.closed)return;
 s.route=s.route==="product"?"hold":"product";
 const text="XV-07: aliran diarahkan ke "+(s.route==="hold"?"TK-03 tahan.":"TK-02 hasil.");
 s.service++;s.log.push(text);s.events.push({t:s.t,text});
}
export function tick(s,dt){
 if(s.closed)return;
 s.t+=dt;s.flow+=(flowModes[s.mode]-s.flow)*(1-Math.exp(-dt/.85));
 s.feed+=(s.feedSet-s.feed)*(1-Math.exp(-dt/2.25));
 s.actual+=(equilibrium(s.flow,s.feed,s.rate).hot-s.actual)*(1-Math.exp(-dt/2.1));
 if(s.actual>LIMIT)s.offSpec+=dt;
 const good=s.actual<=LIMIT&&indicated(s)<=LIMIT&&Math.abs(s.bias)<=.5;
 s.stable=good?s.stable+dt:0;
 // Mass buckets reflect the simulated destination and true temperature, never sensor bias.
 const room=s.route==="hold"?holdCapacity-s.lots.diverted:productCapacity*.61-s.lots.accepted-s.lots.rejected;
 const dm=Math.max(0,Math.min(s.rate*dt,room,feedCapacity*.78-s.moved));
 s.blocked=dm<s.rate*dt-1e-8;
 if(s.route==="hold")s.lots.diverted+=dm;
 else if(s.actual<=LIMIT)s.lots.accepted+=dm;
 else s.lots.rejected+=dm;
 s.moved+=dm;
 s.feedLevel=78-s.moved/feedCapacity*100;
 s.productLevel=39+(s.lots.accepted+s.lots.rejected)/productCapacity*100;
 s.holdLevel=s.lots.diverted/holdCapacity*100;
 if(!s.history.length||s.t-s.history[s.history.length-1].t>=.25){
  s.history.push({t:s.t,v:indicated(s),flow:s.flow,feed:s.feed,feedLevel:s.feedLevel,productLevel:s.productLevel});
  if(s.history.length>120)s.history.shift();
 }
}
export function handoverBlock(s){
 if(s.closed)return "closed";
 // Only report observable problems. The hidden 'restricted' state is not a command.
 if(s.mode==="boost")return "test-mode";
 if(s.route!=="product")return "holding";
 if(s.rate!==nominalRate)return "reduced";
 if(s.blocked)return "no-transfer";
 if(s.stable<2)return "outlet-window";
 if(!s.held||s.held.port!=="outlet")return "no-product-hold";
 if(s.held.t<=s.changedAt||s.held.actual>LIMIT||s.held.shown>LIMIT||
    Math.abs(s.held.actual-s.held.shown)>.5||s.mode!=="normal")return "recheck";
 return null;
}
export function closeRound(s){
 if(handoverBlock(s))return false;
 s.closed=true;return true;
}
