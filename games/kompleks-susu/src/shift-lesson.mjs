import {create,indicated,limit} from './model.mjs';
const f=(v,n=1)=>v.toLocaleString('id-ID',{minimumFractionDigits:n,maximumFractionDigits:n});
const temp=v=>f(v)+' °C';
const flow=v=>f(v,2)+' kg/s';
export function shiftLesson(s){
 // Diagnosis is disclosed retrospectively, never while the player is investigating.
 if(!s.closed||!s.held)return null;
 const start=create(s.fault),verified=temp(s.held.actual);
 let core;
 if(s.fault==='flow'){
  core={
   title:'Aliran pendingin memengaruhi suhu produk',
   evidence:`Pendingin ${flow(start.flow)} → ${flow(s.flow)}. Suhu outlet aktual ${temp(start.actual)} → ${temp(s.actual)}.`,
   takeaway:'Aliran pendingin yang pulih membantu HX-04 memindahkan lebih banyak panas. Pelankan umpan untuk mengurangi beban sementara, bukan untuk memperbaiki penyebab gangguan.',
  };
 }else if(s.fault==='sensor'){
  core={
   title:'Alarm tidak selalu berarti prosesnya bermasalah',
   evidence:`Saat shift mulai, TT-04 menunjukkan ${temp(indicated(start))}, tetapi suhu outlet aktual dalam simulasi ${temp(start.actual)}. HOLD terakhirmu ${verified}.`,
   takeaway:'Probe independen membantu membedakan gangguan pengukuran dari gangguan proses. Memperbaiki bacaan panel tidak sama dengan mendinginkan produk.',
  };
 }else{
  core={
   title:'Perubahan di hulu terasa di outlet',
   evidence:`Umpan ${temp(start.feed)} → ${temp(s.feed)}. Outlet aktual ${temp(start.actual)} → ${temp(s.actual)}.`,
   takeaway:'HX-04 menerima umpan lebih panas dari kondisi nominal. Membandingkan suhu umpan dan outlet membantu membedakan beban dari hulu dan masalah pada pendingin.',
  };
 }
 core.route=s.lots.diverted>.05?`Pengalihan menahan ${f(s.lots.diverted)} kg di TK-03. Langkah itu mengubah tujuan aliran, bukan suhunya.`:'';
 core.verified=`Bacaan HOLD akhir ${verified}; batas produk ${temp(limit)}.`;
 return core;
}
