import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import { readFile } from 'node:fs/promises';
import * as productionModel from '../src/model.mjs';

const dt = .05;
const horizon = 100;
const coordinates = { spawn:-5.49, rate:-1.70, pump:2.55, divert:5.08, probe:.62, handover:-5.05 };
const policies = [
  { key:'direct', label:'Langsung ke P-04', intermediate:null, early:null },
  { key:'slow', label:'Pelankan FC-01', intermediate:'rate', early:'toggleRate' },
  { key:'divert', label:'Alihkan ke TK-03', intermediate:'divert', early:'toggleRoute' },
];
const diagnosisWindows = [12,30,60];
const speed = 2.18; // horizontal walking speed in the current game

export function run({policy,diagnosis,walkFactor=1,model=productionModel}){
 const {create,handoverBlock,hold,holdCapacity,limit,nominalRate,probe,pump,tick,toggleRate,toggleRoute}=model;
 const s=create('flow');
 const travel=(a,b)=>Math.abs(coordinates[a]-coordinates[b])/speed*walkFactor;
 const readyAt=diagnosis+(policy.intermediate===null ? 0 : .7+
   Math.max(0,travel('spawn',policy.intermediate)+travel(policy.intermediate,'pump')-travel('spawn','pump')));
 const earlyAt=policy.intermediate===null ? Infinity : 3.5+travel('spawn',policy.intermediate)+.35;
 let earlyDone=false, servicedAt=null, nominalAt=null, verifyAt=null, routeBackAt=null, panelAt=null;
 let validAt=null, firstInSpec=null, stoppedFor=0, stalledAt=null;
 for(let step=0;step<=Math.round(horizon/dt);step++){
  const now=step*dt;
  if(!earlyDone&&now>=earlyAt){if(policy.early)model[policy.early](s);earlyDone=true;}
  if(servicedAt===null&&now>=readyAt){
   pump(s);servicedAt=now;
   if(policy.key==='slow')nominalAt=now+travel('pump','rate')+.35;
   else verifyAt=now+travel('pump','probe')+.35;
  }
  if(nominalAt!==null&&now>=nominalAt&&s.rate!==nominalRate){
   toggleRate(s);
   verifyAt=now+travel('rate','probe')+.35;
  }
  if(verifyAt!==null&&now>=verifyAt&&panelAt===null&&routeBackAt===null){
   const sample=probe(s,'outlet');
   // The policy reacts to sampled evidence and panel reading, not the fault state.
   if(sample.actual<=limit&&sample.shown<=limit&&Math.abs(sample.actual-sample.shown)<=.5&&s.stable>=2){
    hold(s);
    if(policy.key==='divert')routeBackAt=now+travel('probe','divert')+.35;
    else panelAt=now+travel('probe','handover')+.35;
   } else verifyAt=now+.5;
  }
  if(routeBackAt!==null&&now>=routeBackAt&&s.route==='hold'){
   toggleRoute(s);panelAt=now+travel('divert','handover')+.35;
  }
  if(panelAt!==null&&now>=panelAt&&validAt===null&&!handoverBlock(s))validAt=now;
  if(firstInSpec===null&&s.actual<=limit)firstInSpec=now;
  if(step===Math.round(horizon/dt))break;
  tick(s,dt);
  if(s.blocked){stoppedFor+=dt;if(stalledAt===null)stalledAt=now+dt;}
 }
 const raw={policy:policy.key,diagnosis,walkFactor,validAt,firstInSpec,stalledAt,stoppedFor,...s.lots,moved:s.moved};
 assert(Math.abs(raw.moved-(raw.accepted+raw.rejected+raw.diverted))<1e-7,'all moved mass accounted for');
 assert(raw.diverted<=holdCapacity+1e-7,'holding capacity enforced by game');
 assert(raw.validAt!==null,'scripted case can hand over');
 return raw;
}
const round=x=>x===null?'—':x.toFixed(1).replace('.',',');
function report(rows){
 const table=rows.filter(row=>row.walkFactor===1).map(r=>
   `| ${r.diagnosis} | ${policies.find(p=>p.key===r.policy).label} | ${[r.accepted,r.rejected,r.diverted,r.stoppedFor,r.validAt].map(round).join(' | ')} |`
 ).join('\n');
 const ranks=diagnosisWindows.map(d=>{
   const groups=[.8,1,1.2].map(f=>{
    const current=rows.filter(r=>r.diagnosis===d&&r.walkFactor===f);
    return [current.slice().sort((a,b)=>a.accepted-b.accepted).at(-1).policy,current.slice().sort((a,b)=>b.rejected-a.rejected).at(-1).policy].join('/');
   });
   return `- ${d} detik: ${groups.join(', ')}.`;
 }).join('\n');
 return `# PlantDoctor: keseimbangan Kasus 01\n\nSumber: model produksi PlantDoctor; FC-01 rendah ${round(productionModel.slowRate)} kg/s. Jalankan ulang dengan \`node qa/shift-balance.mjs\` (JSON) atau \`--markdown\`. Uji hanya model; uji pemain tetap diperlukan.\n\n| Siap servis dasar (dtk) | Strategi | Sesuai ke TK-02 (kg) | Tidak sesuai ke TK-02 (kg) | Ditahan di TK-03 (kg) | Transfer berhenti (dtk) | Serah terima siap (dtk) |\n|---:|---|---:|---:|---:|---:|---:|\n${table}\n\n### Asumsi dan batas\n\n- Satu simulasi deterministik untuk setiap kombinasi: tiga strategi × tiga waktu diagnosis × tiga faktor durasi jalan (0,8 / 1 / 1,2), total ${rows.length} simulasi. Tabel memakai faktor 1. Simulasi berjalan sampai 100 detik supaya massa dibandingkan pada jendela yang sama; tidak menutup shift ketika pertama kali memenuhi syarat.\n- Waktu diagnosis dasar adalah skenario, bukan waktu playtest terukur. Tambahan detur dihitung dari posisi alat dan kecepatan jalan dalam game, plus jeda interaksi yang dipilih untuk uji. Uji tidak menyimulasikan kamera, waktu membaca dashboard, atau kesalahan manusia.\n- Ketiganya tetap memperbaiki P-04. FC-01 dipulihkan ke nominal; untuk XV-07, tunggu verifikasi outlet sebelum kembali ke TK-02. Probe dibaca tiap 0,5 detik setelah tiba. Skor ini bukan kriteria lulus otomatis dan bukan petunjuk operasi pabrik nyata.\n\n### Cek sensitivitas\n\nUrutan waktu berjalan 0,8 / 1 / 1,2: strategi dengan produk sesuai paling banyak / produk tidak sesuai paling sedikit.\n\n${ranks}\n\n### Yang perlu diuji pemain\n\nJalankan Kasus 01 tanpa bocoran, satu orang per percobaan awal jika memungkinkan. Catat kapan pemain pertama kali membaca TT-04, menyadari opsi FC-01/XV-07, dan paham bahwa memperbaiki gejala tidak sama dengan memulihkan operasi nominal. Minta pemain menjelaskan sendiri mengapa memilih rute/laju itu dan membaca tiga angka hasil shift. Uji bukan untuk mengarahkan semua pemain ke jawaban yang sama.\n`;
}

if(import.meta.url===pathToFileURL(process.argv[1]).href){
 const matrix=model=>[.8,1,1.2].flatMap(walkFactor=>diagnosisWindows.flatMap(diagnosis=>policies.map(policy=>run({policy,diagnosis,walkFactor,model}))));
 const rows=matrix(productionModel);
 assert.deepEqual(rows,matrix(productionModel),'deterministic replay');
 if(process.argv.includes('--compare-150')){
  const source=await readFile(new URL('../src/model.mjs',import.meta.url),'utf8');
  const original='slowRate='+productionModel.slowRate+',';
  assert.equal(source.split(original).length,2,'exactly one isolated model setting is being compared');
  const isolated=source.replace(original,'slowRate=1.5,');
  const model=await import('data:text/javascript;base64,'+Buffer.from(isolated).toString('base64'));
  assert.equal(model.slowRate,1.5);
  const candidate=matrix(model);
  for(let i=0;i<rows.length;i++)if(rows[i].policy!=='slow')assert.deepEqual(rows[i],candidate[i],'unchanged policies match');
  const md=report(rows)+'\n### Pembanding terisolasi: FC-01 lama 1,50 kg/s\n\nPengaturan rilis sebelumnya. Ulangi dengan \`node qa/shift-balance.mjs --compare-150 --markdown\`. Angka dari model yang sama; hanya setelan FC-01 rendah di salinan dalam memori yang berbeda.\n\n'+
   '| Diagnosis (dtk) | Strategi | Sesuai (kg) | Tidak sesuai (kg) | Ditahan (kg) | Serah terima siap (dtk) |\n|---:|---|---:|---:|---:|---:|\n'+candidate.filter(r=>r.walkFactor===1).map(r=>`| ${r.diagnosis} | ${policies.find(p=>p.key===r.policy).label} | ${[r.accepted,r.rejected,r.diverted,r.validAt].map(round).join(' | ')} |`).join('\n')+'\n';
  process.stdout.write(process.argv.includes('--markdown')?md:JSON.stringify({released:rows,candidate},null,2)+'\n');
 }else process.stdout.write(process.argv.includes('--markdown')?report(rows):JSON.stringify(rows,null,2)+'\n');
}
