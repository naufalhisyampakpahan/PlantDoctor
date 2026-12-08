import test from 'node:test';
import assert from 'node:assert/strict';
import {processAudio,pumpSound} from './process-audio.mjs';

function fake(){
 const param=()=>({value:0,targets:[],setTargetAtTime(v){this.targets.push(v)},setValueAtTime(){},linearRampToValueAtTime(){},exponentialRampToValueAtTime(){}});
 const node=()=>({connect(){},disconnect(){}});
 const c={state:'suspended',currentTime:0,destination:node(),tones:[],gains:[],
  resume:async()=>{c.state='running';},close:async()=>{c.state='closed';},
  createGain(){const n={...node(),gain:param()};c.gains.push(n);return n;},
  createStereoPanner:()=>({...node(),pan:param()}),
  createOscillator(){const n={...node(),frequency:param(),start(){},stop(){}};c.tones.push(n);return n;}
 };
 return c;
}
const near={flow:2,distance:2,right:1,alarm:false};
test('pump sound follows actual flow and fades over distance',()=>{
 assert(pumpSound(near).pitch>pumpSound({...near,flow:.94}).pitch);
 assert(pumpSound(near).gain>0);
 assert.equal(pumpSound({...near,distance:14}).gain,0);
 assert.equal(pumpSound(near).pan,.85);
});
test('gesture gating, pause, mute and alarm debounce',async()=>{
 const c=fake(),a=processAudio({contextFactory:()=>c});
 a.setActive(true);
 assert.equal(c.tones.length,0);
 assert.equal(await a.unlock(),true);
 assert.equal(c.tones.length,2);
 a.update({...near,alarm:true});assert.equal(c.tones.length,4);
 a.update({...near,alarm:true});assert.equal(c.tones.length,4);
 a.setActive(false);assert.equal(c.gains[0].gain.targets.at(-1),0);
 assert.equal(a.cue('hold'),false);
 a.setActive(true);a.setEnabled(false);assert.equal(a.cue('valve'),false);
 a.setEnabled(true);assert(a.cue('valve'));assert.equal(c.tones.length,6);
 c.tones.slice(2).forEach(o=>o.onended());
 c.currentTime=12.1;a.update({...near,alarm:true});assert.equal(c.tones.length,8);
 for(let i=0;i<20;i++)a.cue('valve');
 assert.equal(c.tones.length,14,'at most 8 unfinished cue oscillators');
 a.dispose();assert.equal(a.status().context,'closed');
});
test('unavailable audio does not block gameplay',async()=>{
 const a=processAudio({contextFactory(){throw new Error('No audio output');}});
 a.setActive(true);assert.equal(await a.unlock(),false);a.update(near);
 assert.equal(a.cue('hold'),false);
});
test('explicit audio output test works from a paused and muted menu',async()=>{
 const c=fake(),a=processAudio({contextFactory:()=>c});
 a.setEnabled(false);
 assert.equal(await a.testTone(),true);
 assert.equal(c.tones.length,4);
 assert(c.tones.slice(2).every(o=>o.frequency.value>400));
 assert.equal(c.gains[0].gain.targets.at(-1),0);
 assert.equal(a.status().enabled,false);
 assert.equal(a.cue('alarm'),false);
});
