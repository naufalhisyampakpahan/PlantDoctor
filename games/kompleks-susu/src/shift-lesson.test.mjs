import test from 'node:test';
import assert from 'node:assert/strict';
import {create,pump,swap,conditionFeed,tick,probe,hold,closeRound,toggleRoute} from './model.mjs';
import {shiftLesson} from './shift-lesson.mjs';

for(const [fault,act,expected] of [['flow',pump,/Aliran pendingin/],['sensor',swap,/Alarm tidak selalu/],['feed',conditionFeed,/hulu/]]){
 test(fault+' returns case-specific evidence only after valid handover',()=>{
  const s=create(fault);assert.equal(shiftLesson(s),null);
  if(fault==='flow'){toggleRoute(s);tick(s,1);toggleRoute(s);}
  act(s);for(let i=0;i<360;i++)tick(s,.05);
  probe(s,'outlet');hold(s);assert.equal(shiftLesson(s),null);assert(closeRound(s));
  const lesson=shiftLesson(s);assert.match(lesson.title,expected);assert.match(lesson.verified,/61,5 °C/);
  if(fault==='flow'){assert.match(lesson.evidence,/0,94 kg\/s.*2,00 kg\/s/);assert.match(lesson.route,/2,0 kg/);}
  if(fault==='sensor'){assert.match(lesson.evidence,/63,4 °C.*60,0 °C/);assert.equal(lesson.route,'');}
 });
}
