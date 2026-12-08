import test from 'node:test';
import assert from 'node:assert/strict';
import {newDairy,command,step,advance,inventory,auditMass,Q,comparison} from './dairy.mjs';
const run=(s,n)=>{while(n--)step(s);assert.equal(auditMass(s),0);};
test('audit: neraca tangan dan tiga strategi dari snapshot sama',()=>{
 assert.deepEqual(comparison().map(x=>[x.buffer/Q,x.hold/Q]),[[800,0],[700,0],[600,200]]);
});
test('audit: tangki penuh mencegah luapan; rute baru tidak menguras isi lama',()=>{
 const s=newDairy();command(s,'route','hold');run(s,60);
 assert.equal(inventory(s).hold,200*Q);assert.equal(inventory(s).buffer,600*Q);
 assert.ok(s.full>0);command(s,'route','buffer');run(s,120);
 assert.equal(inventory(s).buffer,1000*Q);assert.equal(auditMass(s),0);
});
test('audit: penerimaan belum diperhitungkan sampai ada ruang dan hanya sekali',()=>{
 const s=newDairy();assert.match(command(s,'receive'),/menunggu/);run(s,48);
 command(s,'receive');assert.equal(s.received,true);
 assert.match(command(s,'receive'),/sudah/);assert.equal(auditMass(s),0);
});
test('audit: dua pemulihan aman, dari kondisi awal sama, dengan biaya berbeda',()=>{
 const play=plan=>{
  const s=newDairy();command(s,'feed',plan);
  run(s,48);command(s,'inspect');command(s,'recover');
  run(s,76);command(s,'record','S01');command(s,'release','S01');command(s,'ship','S01');
  command(s,'close','Keluar lebih besar dari masuk.');assert.equal(s.closed,true);
  assert.equal(inventory(s).sent,500*Q);assert.equal(auditMass(s),0);return inventory(s);
 };
 assert.ok(play('slow').buffer>play('stop').buffer);
});
test('audit: operasi pengemas independen dari mutu; bukti hilang/usang tidak meloloskan lot',()=>{
 const s=newDairy();assert.match(command(s,'recover'),/Periksa/);
 command(s,'inspect');command(s,'recover');run(s,91);command(s,'record','S02');
 assert.match(command(s,'release','S02'),/ditolak/);command(s,'hold','S02');
 command(s,'record','S01');command(s,'release','S01');run(s,73);
 assert.match(command(s,'ship','S01'),/ditolak/);
 command(s,'record','S01');command(s,'ship','S01');assert.equal(inventory(s).sent,500*Q);
 assert.equal(auditMass(s),0);
});
test('audit: material ditahan tidak bisa dikirim; langkah deterministik dan keadaan tersimpan utuh',()=>{
 const a=newDairy();command(a,'route','hold');advance(a,11.5);
 const b=JSON.parse(JSON.stringify(a));advance(a,36.5);for(let n=0;n<73;n++)advance(b,.5);
 assert.deepEqual(a,b);command(a,'record','R17');assert.match(command(a,'release','R17'),/TK-13/);
});
test('audit: lot dari truk dapat ditelusuri sampai dikirim tanpa mengizinkan lot lain',()=>{
 const s=newDairy();
 run(s,48);
 assert.match(command(s,'receive'),/R18/);
 assert.equal(inventory(s).raw,750*Q);
 command(s,'record','R18');assert.equal(s.proof.R18,undefined);
 command(s,'inspect');command(s,'recover');run(s,100);
 command(s,'record','S01');command(s,'release','S01');command(s,'ship','S01');
 run(s,100);command(s,'record','R17');command(s,'release','R17');command(s,'ship','R17');
 run(s,90);command(s,'record','R18');command(s,'release','R18');command(s,'ship','R18');
 assert.ok(s.sent.some(lot=>lot.id==='R18'&&lot.u===350*Q));
 assert.equal(inventory(s).sent,1450*Q);
 assert.equal(inventory(s).packed,100*Q);
 assert.equal(auditMass(s),0);
});
