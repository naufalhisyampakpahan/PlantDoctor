import test from 'node:test';
import assert from 'node:assert/strict';
import {newDairy,command,step,advance,inventory,auditMass,Q} from './dairy.mjs';
import {allocate,coldLimit,nextTruck} from './dairy-services.mjs';
const run=(s,n)=>{while(n--)step(s);assert.equal(auditMass(s),0);};
function proof(s,id){
 assert.match(command(s,'sample',id),/dicatat/);
 assert.match(command(s,'assay'),/mulai/);
 run(s,18);command(s,'readlab',id);
}
function coldStart(){
 const s=newDairy('lab');
 command(s,'feed','slow');command(s,'priority','cold');return s;
}
test('CH-21: alokasi permintaan tidak melebihi kapasitas atau permintaan',()=>{
 for(let p=0;p<=80;p++)for(let c=0;c<=90;c++)for(const mode of ['balanced','cold','process']){
  const a=allocate(p,c,mode);
  assert.ok(a.process>=0&&a.process<=p&&a.cold>=0&&a.cold<=c);assert.equal(a.process+a.cold,Math.min(100,p+c));
 }
});
test('LM-21: sampel milik lot; antre, hasil belum siap, dan bukti buruk tidak meloloskan kirim',()=>{
 const s=coldStart();
 assert.match(command(s,'sample','R17'),/ditolak/);
 assert.match(command(s,'release','A21'),/belum dibaca/);
 command(s,'sample','A21');assert.match(command(s,'sample','A22'),/Sudah/);
 command(s,'assay');command(s,'sample','A22');assert.match(command(s,'assay'),/sedang/);
 assert.match(command(s,'readlab','A21'),/belum siap/);
 run(s,18);assert.match(command(s,'release','A21'),/belum dibaca/);
 assert.match(command(s,'readlab','A21'),/memenuhi/);
 command(s,'assay');run(s,18);assert.match(command(s,'readlab','A22'),/TIDAK/);
 assert.match(command(s,'release','A22'),/tidak memenuhi/);
});
test('GD-21: siapkan dulu, pintu menaikkan beban tanpa menggandakan massa; A21 kirim dan A22 ditahan',()=>{
 const s=coldStart();proof(s,'A21');command(s,'release','A21');
 assert.match(command(s,'ship','A21'),/siapkan/);const inv=inventory(s);
 command(s,'stage','A21');assert.deepEqual(inventory(s),inv);run(s,1);
 assert.ok(s.services.last.coldNeed>=68);assert.equal(s.services.staged,'A21');
 assert.match(command(s,'ship','A21'),/OUT-07/);
 assert.equal(inventory(s).sent,300*Q);assert.equal(auditMass(s),0);
 proof(s,'A22');command(s,'hold','A22');
 assert.match(command(s,'close','A21 berangkat dengan bukti; gudang diprioritaskan.'),/diserahkan/);
 assert.equal(s.closed,true);
});
test('CH-21: pilihan menjaga gudang mengurangi laju proses; pemulihan tidak menghapus paparan',()=>{
 const cold=newDairy('lab'),proc=newDairy('lab');
 command(cold,'priority','cold');command(proc,'priority','process');
 run(cold,35);run(proc,35);
 assert.equal(cold.services.stress,0);
 assert.ok(proc.services.stress>cold.services.stress&&proc.last.in>cold.last.in);
 const prior=proc.services.exposure.A21;assert.ok(prior>0);
 command(proc,'priority','cold');command(proc,'feed','slow');run(proc,30);
 assert.equal(proc.services.stress,0);assert.ok(proc.services.exposure.A21>=prior);
});
test('GD-21: paparan membatalkan izin aktif; uji ulang tidak menghapus riwayat risiko',()=>{
 const s=coldStart();proof(s,'A21');command(s,'release','A21');command(s,'stage','A21');
 command(s,'feed','normal');command(s,'priority','process');run(s,85);
 assert.ok(s.services.exposure.A21>=coldLimit);assert.equal(s.services.staged,null);
 assert.match(command(s,'ship','A21'),/paparan/);assert.equal(s.decisions.A21,'hold');
 command(s,'priority','cold');command(s,'feed','stop');proof(s,'A21');
 assert.match(command(s,'release','A21'),/paparan/);assert.equal(inventory(s).sent,0);
 assert.match(command(s,'close','Kedua lot ditahan karena riwayat pendinginan.'),/diserahkan/);
});
test('GD-21: truk awal terlewat masih bisa dikirim di slot berikut; hasil lab usang harus diulang',()=>{
 const s=coldStart();proof(s,'A21');command(s,'release','A21');run(s,120);
 assert.match(command(s,'ship','A21'),/kedaluwarsa/);run(s,180-s.t);
 assert.equal(nextTruck(s).wait,25);proof(s,'A21');command(s,'release','A21');command(s,'stage','A21');
 assert.match(command(s,'ship','A21'),/Tunggu/);run(s,7);
 assert.match(command(s,'ship','A21'),/OUT-08/);assert.equal(s.services.late,1);
});
test('LM-21: bukti usang sebelum uji dan langkah waktu konsisten',()=>{
 const a=coldStart();command(a,'sample','A21');run(a,66);
 assert.match(command(a,'assay'),/usang/);
 const b=structuredClone(a);advance(a,9.5);for(let i=0;i<19;i++)advance(b,.5);
 assert.deepEqual(a,b);
});
