const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));

// A locational machine bed; rate derives from the actual measured coolant flow.
export function pumpSound({flow,distance,right,silent=false}){
 const strength=clamp(flow/2.45,0,1);
 const proximity=clamp(1-distance/7,0,1);
 return {pitch:51+21*strength,gain:silent?0:(.074+.096*strength)*proximity**1.45,pan:clamp(right,-.85,.85)};
}
const preview=[[440,.18,0],[660,.23,.23]];
const cues={
 valve:[[160,.069,0],[99,.093,.065]],
 rate:[[250,.065,0],[194,.078,.069]],
 pump:[[182,.14,0]],
 hold:[[645,.075,0],[785,.085,.09]],
 alarm:[[486,.115,0],[486,.115,.183]],
};

export function processAudio({contextFactory=()=>new AudioContext()}={}){
 let ctx,master,bed,pan,drive,harmonic;
 let enabled=true,active=false,severe=false,alarmAudible=false,nextAlarm=0,lastMix=null;
 const live=new Set();
 function build(){
  ctx=contextFactory();
  master=ctx.createGain();
  master.gain.value=0;
  master.connect(ctx.destination);
  bed=ctx.createGain();bed.gain.value=0;
  pan=ctx.createStereoPanner?.();
  if(pan){bed.connect(pan);pan.connect(master);}else bed.connect(master);
  drive=ctx.createOscillator();harmonic=ctx.createOscillator();
  const upper=ctx.createGain();upper.gain.value=.40;
  drive.type='sine';harmonic.type='triangle';
  drive.frequency.value=48;harmonic.frequency.value=96;
  drive.connect(bed);harmonic.connect(upper);upper.connect(bed);
  drive.start();harmonic.start();
 }
 function mix(){if(master)master.gain.setTargetAtTime(enabled&&active?.63:0,ctx.currentTime,.045);}
 async function unlock({previewOnly=false}={}){
  if(!enabled&&!previewOnly)return false;
  try{
   if(!ctx)build();
   if(ctx.state!=='running')await ctx.resume();
   mix();
   return ctx.state==='running';
  }catch{
   if(!drive||!harmonic){ctx?.close?.().catch(()=>{});ctx=master=bed=pan=drive=harmonic=undefined;}
   return false;
  }
 }
 function tone(note,shape,output=master,peak=.11){
  if(live.size>=8)return;
  const [hz,length,at]=note,t=ctx.currentTime+at;
  const osc=ctx.createOscillator(),env=ctx.createGain();
  osc.type=shape;osc.frequency.value=hz;
  env.gain.setValueAtTime(0,t);env.gain.linearRampToValueAtTime(peak,t+.008);
  env.gain.exponentialRampToValueAtTime(.001,t+length);
  osc.connect(env);env.connect(output);live.add(osc);
  osc.onended=()=>{live.delete(osc);osc.disconnect();env.disconnect();};
  osc.start(t);osc.stop(t+length+.01);
 }
 function cue(kind){
  if(!active||!enabled||ctx?.state!=='running'||!Object.hasOwn(cues,kind))return false;
  for(const note of cues[kind])tone(note,kind==='alarm'||kind==='hold'?'sine':'triangle');
  return true;
 }
 return {
  unlock,cue,
  async testTone(){
   // An explicit test request plays two short notes even if game audio is muted.
   if(!await unlock({previewOnly:true}))return false;
   for(const note of preview)tone(note,'sine',ctx.destination,.19);
   return true;
  },
  setEnabled(v){if(enabled!==!!v){enabled=!!v;mix();}},
  setActive(v){if(active!==!!v){active=!!v;mix();}},
  update(input){
   const previous=severe;severe=!!input.alarm;
   if(!severe)alarmAudible=false;
   if(!ctx||!drive||!harmonic||!active)return;
   const t=ctx.currentTime;
   const m=pumpSound(input);
   if(!lastMix||Math.abs(lastMix.gain-m.gain)>.0008){
    bed.gain.setTargetAtTime(m.gain,t,.14);
    lastMix={...lastMix,gain:m.gain};
   }
   if(!Number.isFinite(lastMix.pitch)||Math.abs(lastMix.pitch-m.pitch)>.1){
    drive.frequency.setTargetAtTime(m.pitch,t,.17);
    harmonic.frequency.setTargetAtTime(m.pitch*2,t,.17);
    lastMix.pitch=m.pitch;
   }
   if(!Number.isFinite(lastMix.pan)||Math.abs(lastMix.pan-m.pan)>.02){
    pan?.pan.setTargetAtTime(m.pan,t,.12);lastMix.pan=m.pan;
   }
   if(severe&&(!previous||!alarmAudible||t>=nextAlarm)&&cue('alarm')){
    alarmAudible=true;nextAlarm=t+12;
   }
  },
  status(){return {enabled,active,context:ctx?.state??'not-started'};},
  dispose(){
   active=false;mix();
   if(ctx?.state!=='closed')ctx?.close().catch(()=>{});
  }
 };
}
