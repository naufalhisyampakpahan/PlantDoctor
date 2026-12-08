export const channels={
 temp:{lo:54,hi:90,keys:["v","feed"],ticks:["90°","72°","54°"],caption:"Oranye: outlet · hijau: umpan · putus-putus: batas latihan 61,5 °C"},
 flow:{lo:0,hi:3,keys:["flow"],ticks:["3,0","1,5","0"],caption:"Aliran pendingin terukur (kg/s) · putus-putus: acuan 2,00 kg/s"},
 levels:{lo:0,hi:100,keys:["feedLevel","productLevel"],ticks:["100%","50%","0%"],caption:"Oranye: tangki umpan · hijau: tangki hasil"}
};
export function windowFor(history){
 const start=history.length?history[0].t:0;
 const end=history.length?history[history.length-1].t:0;
 return {start,end:Math.max(end,start+8)};
}
export function chartPoint(time,value,window,key){
 const {lo,hi}=channels[key];
 return [35+389*(time-window.start)/(window.end-window.start),10+58*(hi-value)/(hi-lo)];
}
export function eventMarks(events,window){
 return events.filter(e=>e.t>=window.start&&e.t<=window.end).slice(-8)
   .map(e=>({ ...e,x:chartPoint(e.t,0,window,"temp")[0] }));
}
