import {initServices,serviceLots,servicesTick,serviceAction,serviceHandover,labError,nextTruck} from './dairy-services.mjs';
// Fictional training parameters. A tick is one game second; 24 ticks = one model minute.
// Fixed-point mass in 1/24 kg: an integer rate in kg/min transfers that many units per tick.
export const Q=24;
export const capacity={raw:750,buffer:1000,hold:200,packed:1000};
const batch=(id,kg)=>({id,u:kg*Q});
const total=a=>a.reduce((n,x)=>n+x.u,0);
const room=(s,k)=>capacity[k]*Q-total(s[k]);
const rates={normal:100,slow:50,stop:0};
export const formatKg=u=>(u/Q).toLocaleString('id-ID',{maximumFractionDigits:1})+' kg';
const rows={
 'S01':{origin:'Stok awal · Zona B02',valid:true,history:'Rekaman proses lengkap sebelum shift.'},
 'S02':{origin:'Stok awal · Zona B02',valid:false,history:'Rekaman proses awal tidak lengkap.'},
 'R17':{origin:'Silo TK-11 · stok awal',valid:true,history:'Simulasi jalur proses normal; pendingin stabil.'},
 'R18':{origin:'Truk TR-18 · penerimaan',valid:true,history:'Simulasi jalur proses normal; pendingin stabil.'},
};
export function newDairy(mode='jam'){
 const service=mode==='lab';
 return {mode,version:1,t:0,countdown:0,feed:'normal',route:'buffer',jam:!service,inspected:false,received:false,
  raw:[batch('R17',service?500:600)],buffer:service?[batch('S01',200)]:[batch('S01',500),batch('S02',100)],hold:[],packed:service?[batch('A21',300),batch('A22',200)]:[],sent:[],
  decisions:{},proof:{},lots:service?{...rows,...serviceLots}:rows,services:service?initServices():null,events:[],trend:[{t:0,u:(service?200:600)*Q,in:100,out:service?160:0}],last:{in:service?76:100,out:service?160:0},
  peakBuffer:(service?200:600)*Q,full:0,closed:false,receivedAt:null,recoveredAt:null,forced:false,explanation:''};
}
function transfer(from,to,n){
 let moved=0;
 while(n>0&&from.length){
  const part=from[0],u=Math.min(n,part.u),tail=to.at(-1);
  if(tail?.id===part.id)tail.u+=u;else to.push({id:part.id,u});
  part.u-=u;n-=u;moved+=u;if(!part.u)from.shift();
 }
 return moved;
}
export function inventory(s){return Object.fromEntries(['raw','buffer','hold','packed','sent'].map(k=>[k,total(s[k])]));}
export function auditMass(s){const v=inventory(s);return (1200+(s.received?350:0))*Q-Object.values(v).reduce((a,b)=>a+b,0);}
function log(s,text){s.events.push({t:s.t,text});return text;}
export function step(s){
 if(s.closed)return;
 s.t++;
 const out=s.jam?0:transfer(s.buffer,s.packed,Math.min(160,room(s,'packed')));
 const nominal=rates[s.feed];
 const requested=s.services?servicesTick(s,nominal,text=>log(s,text)):nominal;
 const into=transfer(s.raw,s[s.route],Math.min(requested,room(s,s.route)));
 s.last={in:s.route==='buffer'?into:0,out};
 if(requested&&s.raw.length&&room(s,s.route)===0){
  s.full++;
  if(!s.forced)log(s,'Interlock latihan: tujuan penuh. Alihkan atau hentikan umpan; stok tidak meluap.');
  s.forced=true;
 }else s.forced=false;
 const level=total(s.buffer);s.peakBuffer=Math.max(s.peakBuffer,level);
 if(s.t%2===0){s.trend.push({t:s.t,u:level,...s.last});if(s.trend.length>180)s.trend.shift();}
}
export function advance(s,dt){
 if(s.closed||!Number.isFinite(dt)||dt<0)return;
 s.countdown+=dt;
 while(s.countdown>=1){s.countdown--;step(s);}
}
function lotAt(s,id){return ['buffer','hold','packed','sent'].some(k=>s[k].some(b=>b.id===id));}
export function evidenceFresh(s,id){
 const p=s.proof[id];
 return !!p?.ok&&s.t-p.t<=72;
}
export function confirmable(s){
 if(s.services)return serviceHandover(s);
 if(s.jam)return 'PK-01 masih berhenti.';
 if(!Object.keys(s.decisions).some(id=>s.decisions[id]==='hold'||s.sent.some(b=>b.id===id)))return 'Selesaikan keputusan satu lot: tahan atau kirim.';
 return '';
}
export function command(s,action,value){
 if(s.closed)return 'Shift sudah diserahkan.';
 if(s.services){
  const result=serviceAction(s,action,value,text=>log(s,text));
  if(result!==null)return result;
 }
 if(action==='receive'){
  if(s.received)return 'TR-18 sudah diterima.';
  if(room(s,'raw')<350*Q)return 'TR-18 menunggu: butuh 350 kg ruang kosong di TK-11.';
  s.raw.push(batch('R18',350));s.received=true;s.receivedAt=s.t;
  return log(s,'TR-18 diterima. 350 kg, lot R18 → TK-11.');
 }
 if(action==='feed'&&Object.hasOwn(rates,value)){
  if(s.feed===value)return 'Laju sudah dipilih.';
  s.feed=value;return log(s,'Umpan '+rates[value]+' kg/menit. '+(value==='stop'?'Tidak ada aliran baru; putuskan nasib TR-18.':'Bandingkan laju masuk dan keluar pada grafik.'));
 }
 if(action==='route'&&['buffer','hold'].includes(value)){
  if(s.route===value)return 'Rute sudah dipilih.';
  s.route=value;return log(s,value==='hold'?'Aliran baru menuju TK-13. Isi lama TK-12 tidak ikut pindah.':'Aliran baru menuju TK-12.');
 }
 if(action==='inspect'){
  if(s.inspected)return 'Catatan: penghalang konveyor terkonfirmasi secara lokal.';
  s.inspected=true;return log(s,'Pemeriksaan lokal: sensor conveyor melihat penghalang. Bukan gangguan mutu.');
 }
 if(action==='recover'){
  if(!s.jam)return 'PK-01 sudah berjalan.';
  if(!s.inspected)return 'Periksa indikator setempat sebelum pemulihan.';
  s.jam=false;s.recoveredAt=s.t;return log(s,'PK-01 dipulihkan. Level turun hanya saat keluar > masuk.');
 }
 if(['record','hold','release','ship'].includes(action)&&Object.hasOwn(s.lots,value)&&lotAt(s,value)){
  if(action==='record'){
   if(s.services)return 'Rekam hasil melalui LM-21. Data panel saja bukan bukti lot.';
   if(s.raw.some(b=>b.id===value)&&!['buffer','hold','packed','sent'].some(k=>s[k].some(b=>b.id===value)))return 'Bukti belum ada: lot masih berada di silo.';
   const row=rows[value];s.proof[value]={ok:row.valid,t:s.t};
   return log(s,value+' · '+row.history+' Bukti direkam pada +'+s.t+' dtk.');
  }
  if(action==='hold'){
   if(s.sent.some(b=>b.id===value))return 'Lot sudah dikirim.';
   if(s.services){s.services.held[value]='keputusan operator';if(s.services.staged===value)s.services.staged=null;}
   s.decisions[value]='hold';return log(s,value+' ditahan untuk peninjauan. Lokasi stok tidak berubah.');
  }
  if(action==='release'){
   if(s.sent.some(b=>b.id===value))return 'Lot sudah dikirim.';
   if(s.hold.some(b=>b.id===value))return 'Lot memiliki bagian di TK-13; perlu tinjauan lanjutan.';
   if(s.services){const error=labError(s,value);if(error)return 'Izin ditolak: '+error+'.';}
   else if(!evidenceFresh(s,value))return 'Izin ditolak: bukti lot belum sah atau sudah usang.';
   s.decisions[value]='release';return log(s,value+' diberi izin kirim, belum berangkat.');
  }
  if(action==='ship'){
   if(s.services){
    const d=s.services,truck=nextTruck(s),error=labError(s,value);
    if(s.decisions[value]!=='release'||error)return 'Kirim ditolak: '+(error||'izin belum ada')+'.';
    if(d.staged!==value)return 'Kirim ditunda: siapkan lot di area muat GD-21.';
    if(truck.wait)return 'Belum ada truk muat. Tunggu '+truck.wait+' detik.';
    d.shipped[value]={truck:truck.id,t:s.t};d.staged=null;if(truck.id!=='OUT-07')d.late++;
   }else if(s.decisions[value]!=='release'||!evidenceFresh(s,value))return 'Kirim ditolak: izin dan bukti sah diwajibkan.';
   if(s.hold.some(b=>b.id===value))return 'Kirim ditolak: lot memiliki bagian di TK-13.';
   if(s.raw.some(b=>b.id===value)||s.buffer.some(b=>b.id===value))return 'Kirim ditunda: lot belum seluruhnya dikemas.';
   const p=s.packed.filter(b=>b.id===value);if(!p.length)return 'Tidak ada kemasan lot ini.';
   s.packed=s.packed.filter(b=>b.id!==value);s.sent.push(...p);
   return log(s,value+' dikirim · '+formatKg(total(p))+(s.services?' · '+s.services.shipped[value].truck:'')+'.');
  }
 }
 if(action==='close'){
  const why=confirmable(s);if(why)return why;
  if(typeof value!=='string'||value.trim().length<8)return s.services?'Tulis satu kalimat tentang keputusan lot dan pendingin.':'Tulis satu kalimat tentang apa yang mengubah level tangki.';
  s.explanation=value.trim().slice(0,300);s.closed=true;return log(s,'Shift diserahkan.');
 }
 return 'Tindakan tidak tersedia.';
}
export function comparison(){
 return ['normal','slow','divert'].map(plan=>{
  const sim=newDairy();
  if(plan==='slow')command(sim,'feed','slow');
  if(plan==='divert')command(sim,'route','hold');
  for(let i=0;i<48;i++)step(sim);
  const v=inventory(sim);return {plan,buffer:v.buffer,hold:v.hold};
 });
}
