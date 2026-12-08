import {newDairy,command,inventory,evidenceFresh,comparison,formatKg,auditMass,advance,Q} from './dairy.mjs';
import {dairyStations} from './dairy-floor.mjs';
import {serviceStations} from './dairy-service-floor.mjs';
import {nextTruck,coldLimit,labValidity,packedFully} from './dairy-services.mjs';
const $=id=>document.getElementById(id);
const fixed=n=>n.toLocaleString('id-ID');
const set=(id,value)=>{const node=$(id);if(node.textContent!==value)node.textContent=value;};
const stationCopy={
 dock:'Terima TR-18 jika silo TK-11 punya ruang untuk 350 kg. Antrean bukan stok pabrik.',
 line:'Ubah laju atau tujuan aliran yang baru masuk. Pantau kemiringan tren TK-12 setelah intervensi.',
 pack:'Indikator lokal membedakan kondisi mesin dari mutu lot. Periksa alat sebelum mengubah status.',
 lab:'Satu alat, satu sampel. Ambil sampel di GD-21, mulai uji di sini, lalu buka hasil berdasarkan ID lot.',
 cold:'Pilih lot di rak untuk mengambil sampel atau menyiapkan pengiriman. Pintu muat yang terbuka menambah kebutuhan pendingin gudang.',
 cool:'Kapasitas CH-21: 100 unit latihan. Beban proses naik bersama target umpan. Pasokan gudang yang kurang menambah stres; pemulihan tidak menghapus paparan lot.',
 release:'Telusuri ID dan lokasi. Bukti berlaku 72 detik game. Tahan adalah keputusan mutu, bukan memindah tangki.',
};
const grouped=(s,k,id)=>s[k].filter(b=>b.id===id).reduce((n,b)=>n+b.u,0);
const names={raw:'TK-11',buffer:'TK-12',hold:'TK-13',packed:'kemasan',sent:'dikirim'};
function whereabouts(s,id){
 return Object.keys(names).flatMap(k=>{const u=grouped(s,k,id);return u?[(s.services&&k==='packed'?'GD-21':names[k])+' '+formatKg(u)]:[];}).join(' · ');
}
function list(id,a){$(id).replaceChildren(...a.map(line=>{const li=document.createElement('li');li.textContent=line;return li;}));}
export function makeDairyUI({onReset,onCommand,beforePanel,onPanelClose}){
 let s=newDairy(), station=null, lot='S01';
 const dialog=$('dairy-station'),actions=$('dairy-station-actions');
 const copy=$('dairy-station-copy');
 const closeDialog=()=>dialog.open&&dialog.close();
 const restart=(mode=s.mode)=>{
  closeDialog();s=newDairy(mode);lot=s.services?'A21':'S01';$('dairy-report').hidden=true;
  $('dairy-services').hidden=!s.services;
  set('dairy-dash-id','KOMPLEKS SUSU / SHIFT '+(s.services?'02':'01'));
  set('dairy-report-heading',s.services?'Laporan shift lab dan gudang':'Laporan shift PK-01');
  set('dairy-map',s.services?'Lorong depan: penerimaan, umpan, PK-01, pos kirim. Putar balik: lab, pendingin, gudang dingin.':'Denah: penerimaan → proses / buffer → pengemas → pos kirim. Berjalan ke panel dan tekan E.');
  onReset();render();
 };
 $('dairy-replay').onclick=()=>restart();
 $('dairy-close-panel').onclick=closeDialog;
 dialog.addEventListener('close',()=>{station=null;onPanelClose();});
 function report(){
  const v=inventory(s);
  const peak=' Puncak buffer: '+formatKg(s.peakBuffer)+'.';
  const recovery=s.recoveredAt!==null?'Pengemas pulih pada +'+s.recoveredAt+' dtk.':'Pengemas belum pulih.';
  set('dairy-debrief',recovery+' Saat laju masuk di atas laju keluar, buffer naik. Memulihkan PK-01 membuka jalur keluar; mengurangi laju hanya mengubah seberapa cepat ruang habis.'+peak+(s.full?' Pembatas kapasitas aktif selama '+s.full+' dtk.':''));
  $('dairy-compare-box').hidden=!!s.services;
  if(s.services){
   const d=s.services,ship=d.shipped.A21;
   set('dairy-debrief',(ship?'A21 dikirim lewat '+ship.truck+' pada +'+ship.t+' dtk.':'A21 ditahan dengan bukti.')+' A22 ditahan. Puncak stres gudang '+d.peak+'/100. Kekurangan suplai: proses '+d.shortProcess+' dtk, gudang '+d.shortCold+' dtk. Uji selesai '+d.finished+'. Menjaga suplai gudang dapat mengurangi laju proses; mendinginkan ulang tidak menghapus paparan sebelumnya.');
  }
  set('dairy-explanation','Catatanmu: '+s.explanation);
  set('dairy-ledger','Stok awal 1.200 kg + penerimaan '+(s.received?'350':'0')+' kg = stok akhir '+formatKg(v.raw+v.buffer+v.hold+v.packed)+' + terkirim '+formatKg(v.sent)+'. Selisih: '+formatKg(auditMass(s))+'.');
  list('dairy-report-lots',Object.keys(s.lots).filter(id=>whereabouts(s,id)).map(id=>id+' · '+s.lots[id].origin+' → '+whereabouts(s,id)+' · '+({hold:'ditahan',release:'diizinkan'})[s.decisions[id]]?.toLowerCase()).map(x=>x.replace(/ · undefined$/,' · belum diputus')));
  list('dairy-compare',comparison().map(({plan,buffer,hold})=>({normal:'Umpan 100',slow:'Umpan 50',divert:'Alihkan umpan'})[plan]+': buffer '+formatKg(buffer)+' · tangki tahan '+formatKg(hold)+'.'));
  list('dairy-events',s.events.map(e=>'+'+e.t+' dtk · '+e.text));
  closeDialog();$('dairy-report').hidden=false;
  requestAnimationFrame(()=>{const h=$('dairy-report-heading');h.focus({preventScroll:true});h.scrollIntoView({block:'start'});});
 }
 function act(op, val){
  const before=s.events.length, feedback=command(s,op,val);
  set('dairy-station-feedback',feedback);
  set('message',feedback);
  if(s.events.length!==before)onCommand(op);
  if(s.closed)report();
  render();
 }
 function button(text,op,arg){
  const b=document.createElement('button');b.type='button';b.textContent=text;
  b.onclick=()=>act(op,typeof arg==='function'?arg():arg);actions.append(b);return b;
 }
 function lotPicker({packedOnly=false}={}){
   const label=document.createElement('label');label.append('Pilih lot');
   const select=document.createElement('select');
   for(const id of Object.keys(s.lots).filter(id=>packedOnly?packedFully(s,id):whereabouts(s,id))){
    const opt=document.createElement('option');opt.value=id;opt.textContent=id;select.append(opt);
   }
   select.value=lot;if(!select.value){select.selectedIndex=0;lot=select.value;}
   select.onchange=()=>{lot=select.value;set('dairy-station-feedback','');render();};
   label.append(select);actions.append(label);
 }
 function open(key){
  if(s.closed||dialog.open)return;
  station=key;beforePanel();
  set('dairy-station-title',[...dairyStations,...serviceStations].find(x=>x.key===key).label);
  set('dairy-station-feedback','');actions.replaceChildren();
  if(key==='dock')button('Terima TR-18','receive');
  if(key==='line'){
   for(const [label,v] of [['100 kg/menit','normal'],['50 kg/menit','slow'],['Hentikan umpan','stop']])button(label,'feed',v);
   button('Ke TK-12','route','buffer');button('Alihkan ke TK-13','route','hold');
  }
  if(key==='pack'){button('Periksa PK-01','inspect');button('Pulihkan pengemas','recover');}
  if(key==='lab'){
   lotPicker({packedOnly:true});
   button('Mulai uji sampel yang dibawa','assay');button('Baca hasil lot terpilih','readlab',()=>lot);
  }
  if(key==='cold'){
   lotPicker({packedOnly:true});
   button('Ambil sampel lot','sample',()=>lot);button('Kembalikan sampel','return-sample');
   button('Siapkan lot di area muat','stage',()=>lot);button('Kembalikan lot ke rak','unstage');
  }
  if(key==='cool'){
   button('Bagi proporsional','priority','balanced');button('Utamakan gudang','priority','cold');button('Utamakan proses','priority','process');
  }
  if(key==='release'){
   lotPicker();
   if(!s.services)button('Rekam bukti lot','record',()=>lot);
   button('Tahan lot','hold',()=>lot);
   button('Beri izin kirim','release',()=>lot);button('Kirim kemasan','ship',()=>lot);
   const note=document.createElement('label');note.append(s.services?'Catatan serah terima: apa dasar keputusan lot dan pendinginmu?':'Catatan serah terima: apa yang mengubah level?');
   const input=document.createElement('input');input.type='text';input.maxLength=300;note.append(input);actions.append(note);
   button('Serahkan shift','close',()=>input.value);
  }
  dialog.showModal();render();
 }
 function render(){
  const v=inventory(s),clock='+'+fixed(s.t)+' dtk game · 24 dtk / menit model';
  set('dairy-time',clock);set('dairy-level',formatKg(v.buffer)+' / 1.000 kg');$('dairy-meter').value=v.buffer/Q;
  set('dairy-in',fixed(s.last.in)+' kg/menit');set('dairy-out',fixed(s.last.out)+' kg/menit');
  set('dairy-truck',s.received?'diterima':'1 menunggu');
  set('dairy-raw',formatKg(v.raw)+' / 750 kg');set('dairy-hold',formatKg(v.hold)+' / 200 kg');
  set('dairy-pack',s.jam?'berhenti':'jalan');set('dairy-dispatch',formatKg(v.packed)+' / '+formatKg(v.sent));
  const start=Math.max(0,s.t-48), end=start+48;
  $('dairy-trace').setAttribute('points',s.trend.filter(p=>p.t>=start).map(p=>[12+(p.t-start)*276/48,77-p.u/(1000*Q)*69].join(',')).join(' '));
  set('dairy-window','Tren TK-12 · '+start+'–'+end+' dtk · 0–1.000 kg');
  const d=s.services,truck=d?nextTruck(s):null;
  const job=d?(d.instrument?'Uji '+d.instrument.id+' · '+(d.instrument.ready-s.t)+' dtk':d.sample?'Dibawa: '+d.sample.id:'Alat siap'):'';
  if(d){
   set('dairy-lab',job);set('dairy-truck-out',truck.wait?'Tunggu '+truck.wait+' dtk':truck.id+' · '+(truck.until-s.t)+' dtk');
   set('dairy-cooling',d.last.process+'/'+d.last.processNeed+' proses · '+d.last.cold+'/'+d.last.coldNeed+' dingin');
   set('dairy-stress',fixed(d.stress)+(d.doorUntil>s.t?' · pintu terbuka':''));
  }
  set('alarm',s.closed?'SHIFT SELESAI':s.jam?'PK-01 · BERHENTI':d?.stress>28?'GD-21 · STRES NAIK':'PK-01 · JALAN');
  $('alarm').classList.toggle('ok',!s.jam&&!(d?.stress>28));set('held',s.forced?'Interlock: tujuan penuh':clock);
  if(station){
   let extra='';
   if(station==='dock')extra=' Ruang kosong: '+formatKg(750*Q-v.raw)+'.';
   if(station==='line')extra=' Umpan: '+({normal:'100',slow:'50',stop:'0'})[s.feed]+' kg/menit · tujuan '+(s.route==='buffer'?'TK-12':'TK-13')+'.';
   if(station==='pack')extra=s.inspected?' Temuan lokal: penghalang konveyor terdeteksi.':' Indikator berhenti tidak menunjukkan akar masalah.';
   if(d&&station==='lab'){
    const r=d.assessment[lot];
    extra=' '+job+'. '+(r?lot+': '+(r.readAt==null?'hasil tersedia; tekan Baca hasil.':s.t-r.ready>labValidity?'hasil usang.':r.ok?'hasil memenuhi kriteria latihan.':'hasil tidak memenuhi kriteria latihan.'):'Hasil lot terpilih belum tersedia.');
   }
   if(d&&station==='cold')extra=' '+(lot?lot+' · '+whereabouts(s,lot)+' · paparan '+(d.exposure[lot]||0)+'/'+coldLimit+'. ':'Rak kosong. ')+'Area muat: '+(d.staged||'kosong')+'.';
   if(d&&station==='cool')extra=' Mode: '+({balanced:'proporsional',cold:'prioritas gudang',process:'prioritas proses'})[d.priority]+'. Suplai/beban: proses '+d.last.process+'/'+d.last.processNeed+', gudang '+d.last.cold+'/'+d.last.coldNeed+'.';
   if(d&&station==='release'&&lot){
    const r=d.assessment[lot];
    extra=' '+lot+': '+whereabouts(s,lot)+'. '+(r?.readAt!=null?(r.ok?'Hasil lab tercatat memenuhi kriteria. ':'Hasil lab tercatat tidak memenuhi. '):'Belum ada hasil lab yang dibaca. ')+'Status: '+({hold:'ditahan',release:'diizinkan'})[s.decisions[lot]]+'.';
   }
   if(!d&&station==='release'&&lot)extra=' '+lot+': '+whereabouts(s,lot)+'. '+(s.proof[lot]?'Bukti: '+(evidenceFresh(s,lot)?'sah':'tidak sah atau usang')+'. ':'Belum ada bukti terekam. ')+ 'Status: '+({hold:'ditahan',release:'diizinkan'})[s.decisions[lot]]+'.';
   copy.textContent=(stationCopy[station]+extra).replace('Status: undefined.','Status: belum diputus.');
  }
 }
 return {restart,open,render,closeDialog,get state(){return s;},get panelOpen(){return dialog.open;},tick(dt){advance(s,dt);}};
}
