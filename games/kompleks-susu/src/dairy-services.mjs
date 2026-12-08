// Fictional, unitless training model. No food-safety or plant operating thresholds.
export const capacityUnits=100;
export const coldLimit=160;
export const analysisSeconds=18;
export const labValidity=105;
export const truckWindow=180;
export const serviceLots={
 A21:{origin:'Stok awal · gudang dingin GD-21',valid:true,history:'Lot pesanan berangkat pagi.'},
 A22:{origin:'Stok awal · gudang dingin GD-21',valid:false,history:'Lot pesanan berangkat pagi.'},
};
export const initServices=()=>({
 priority:'balanced',stress:0,peak:0,doorUntil:0,exposure:{},orderFirst:0,
 assessment:{},sample:null,instrument:null,staged:null,shipped:{},held:{},late:0,
 last:{processNeed:80,coldNeed:50,process:61,cold:39},
 samples:0,finished:0,shortProcess:0,shortCold:0,limits:[]
});
const sum=(parts,id)=>parts.reduce((n,b)=>n+(!id||b.id===id?b.u:0),0);
export const packedFully=(s,id)=>sum(s.packed,id)>0&&!['raw','buffer','hold'].some(k=>sum(s[k],id)>0);
const holdReason=(s,id)=>(s.services.exposure[id]||0)>=coldLimit?'paparan gudang melewati batas latihan':'';
export function allocate(processNeed,coldNeed,mode){
 if(processNeed+coldNeed<=capacityUnits)return {process:processNeed,cold:coldNeed};
 const p=mode==='cold'?Math.max(0,capacityUnits-Math.min(capacityUnits,coldNeed))
  :mode==='process'?Math.min(capacityUnits,processNeed)
  :Math.floor(capacityUnits*processNeed/(processNeed+coldNeed));
 return {process:p,cold:capacityUnits-p};
}
export function labError(s,id){
 const d=s.services,a=d.assessment[id];
 const reason=holdReason(s,id);if(reason)return reason;
 if(!packedFully(s,id))return 'lot belum seluruhnya di gudang';
 if(!a||a.readAt==null)return 'hasil lab belum dibaca';
 if(!a.ok)return 'hasil lab tidak memenuhi kriteria latihan';
 if(s.t-a.ready>labValidity)return 'hasil lab kedaluwarsa';
 return '';
}
export function nextTruck(s){
 // First truck waits 0–179; next windows 205–249, 275–319, and thereafter.
 const t=s.t;
 if(t<truckWindow)return {id:'OUT-07',until:truckWindow,wait:0};
 const delta=t-truckWindow,n=1+Math.floor(delta/70),phase=delta%70;
 const wait=Math.max(0,25-phase);
 return {id:'OUT-'+String(7+n).padStart(2,'0'),until:truckWindow+n*70,wait};
}
export function servicesTick(s,nominal,log){
 const d=s.services;
 const processNeed=nominal?Math.ceil(nominal*.8):0;
 const coldNeed=sum(s.packed)>0?30+Math.ceil(sum(s.packed)/(24*25))+(s.t<d.doorUntil?18:0):0;
 const a=allocate(processNeed,coldNeed,d.priority);
 d.last={...a,processNeed,coldNeed};
 const coldGap=coldNeed-a.cold;
 if(coldGap)d.shortCold++;
 if(a.process<processNeed)d.shortProcess++;
 d.stress=Math.max(0,Math.min(100,d.stress+(coldGap?Math.ceil(coldGap/5):-5)));
 d.peak=Math.max(d.peak,d.stress);
 // Door and shared supply change room stress. Lot custody exposure is cumulative and cannot be
 // reset by cycling the compressor, discarding a sample, or taking a new reading.
 if(d.stress>28)for(const id of new Set(s.packed.map(b=>b.id))){
  const old=d.exposure[id]||0,next=old+Math.ceil((d.stress-28)/20);
  d.exposure[id]=next;
  if(old<coldLimit&&next>=coldLimit){
   d.limits.push(id);s.decisions[id]='hold';d.held[id]='paparan gudang terlalu tinggi';
   if(d.staged===id)d.staged=null;
   log(id+' otomatis ditahan: riwayat paparan gudang melewati batas latihan.');
  }
 }
 const job=d.instrument;
 if(job&&s.t>=job.ready){
  d.assessment[job.id]={ok:!!s.lots[job.id]?.valid&&job.sampleOk,ready:job.ready,sampled:job.sampled,readAt:null};
  d.finished++;d.instrument=null;
  log('Uji '+job.id+' selesai. Baca hasilnya di LM-21.');
 }
 if(s.t===truckWindow)log('OUT-07 berangkat. Lot yang belum dikirim tetap di gudang; pakai slot truk berikutnya.');
 return processNeed?Math.floor(nominal*a.process/processNeed):0;
}
export function serviceAction(s,op,id,log){
 const d=s.services;
 if(op==='priority'){
  if(!['balanced','cold','process'].includes(id))return 'Pilih alokasi yang tersedia.';
  d.priority=id;
  return log('CH-21: '+({balanced:'bagi proporsional',cold:'utamakan gudang',process:'utamakan proses'})[id]+'. Bandingkan beban dan pasokan tiap zona.');
 }
 if(op==='sample'){
  if(!packedFully(s,id))return 'Sampel ditolak: lot belum seluruhnya berada di gudang.';
  if(d.sample)return 'Sudah membawa sampel '+d.sample.id+'. Antar ke LM-21 atau kembalikan.';
  if(d.instrument?.id===id)return 'Lot ini sudah dalam uji.';
  const bad=holdReason(s,id);
  d.sample={id,t:s.t,ok:!bad};d.samples++;
  return log('Sampel bukti '+id+' dicatat dari rak GD-21. Antar ke LM-21.');
 }
 if(op==='return-sample'){
  if(!d.sample)return 'Tidak sedang membawa sampel.';
  const old=d.sample.id;d.sample=null;return log('Sampel '+old+' dikembalikan.');
 }
 if(op==='assay'){
  if(!d.sample)return 'Belum membawa sampel dari GD-21.';
  if(d.instrument)return 'LM-21 sedang menguji '+d.instrument.id+'.';
  const sample=d.sample;d.sample=null;
  if(!packedFully(s,sample.id))return log('Sampel '+sample.id+' tidak mewakili stok gudang saat ini.');
  if(s.t-sample.t>65)return log('Sampel '+sample.id+' usang sebelum diuji. Ambil ulang di gudang.');
  d.instrument={id:sample.id,ready:s.t+analysisSeconds,sampled:sample.t,sampleOk:sample.ok};
  return log('LM-21 mulai uji '+sample.id+'; siap dalam '+analysisSeconds+' detik game.');
 }
 if(op==='readlab'){
  const r=d.assessment[id];
  if(d.instrument?.id===id)return 'Hasil '+id+' belum siap.';
  if(!r)return 'Belum ada hasil uji untuk '+id+'.';
  r.readAt=s.t;
  return log(id+': '+(!r.ok?'TIDAK MEMENUHI kriteria latihan.':s.t-r.ready>labValidity?'hasil usang, uji ulang.':'hasil laboratorium memenuhi kriteria latihan.'));
 }
 if(op==='stage'){
  if(!packedFully(s,id))return 'Siapkan ditolak: cari lot lengkap di rak.';
  if(s.decisions[id]==='hold'||holdReason(s,id))return 'Lot ditahan; jangan pindah ke area muat.';
  if(d.staged&&d.staged!==id)return 'Area muat terisi '+d.staged+'. Kembalikan dulu atau kirim.';
  if(d.staged===id)return id+' sudah siap dimuat.';
  d.staged=id;d.doorUntil=s.t+10;
  return log(id+' disiapkan di area muat. Pintu terbuka 10 detik; beban dingin naik.');
 }
 if(op==='unstage'){
  if(!d.staged)return 'Area muat kosong.';
  const old=d.staged;d.staged=null;return log(old+' dipulangkan ke rak.');
 }
 return null;
}
export function serviceHandover(s){
 const good=s.services.shipped.A21;
 const validHold=s.decisions.A21==='hold'&&!!(holdReason(s,'A21')||s.services.assessment.A21?.readAt!=null&&s.services.assessment.A21.ok===false);
 if(!good&&!validHold)return 'Putuskan pesanan A21: kirim jika berizin atau tahan karena bukti yang tercatat.';
 if(s.decisions.A22!=='hold')return 'A22 belum diberi status tahan.';
 const r=s.services.assessment.A22;
 if(r?.readAt==null&&!holdReason(s,'A22'))return 'Baca bukti lab A22 atau catat alarm paparannya sebelum serah terima.';
 return '';
}
