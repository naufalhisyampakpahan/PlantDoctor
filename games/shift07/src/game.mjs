import * as T from "three";
import {create,measure,pump,swap,tick,indicated,limit,handoverStatus,closeRound,interventionEvidence,measureFlow,flowSampleStatus} from "./model.mjs";
import {trendData,temperatureY} from "./trend.mjs";
const $=id=>document.getElementById(id), mount=$("scene");
let state=create(),round=1,priorRead=0,last=0,loc=null,target=null,face=0,anim=0,logKey="";
const keys={left:false,right:false};
let graphics;
try{graphics=new T.WebGLRenderer({antialias:true,alpha:false,powerPreference:"low-power"});}
catch(e){$("startup").textContent="Browser ini tidak bisa membuka ruang WebGL 2. Coba link yang sama di Chrome atau Firefox.";throw e;}
graphics.setPixelRatio(Math.min(1.5,window.devicePixelRatio||1));
graphics.outputColorSpace=T.SRGBColorSpace;
graphics.domElement.setAttribute("aria-label","Lantai dan alat ruang HX");
mount.prepend(graphics.domElement);
graphics.domElement.addEventListener("webglcontextlost",e=>{e.preventDefault();$("startup").hidden=false;$("startup").textContent="Grafis terputus. Muat ulang halaman untuk mengulang shift."});
const scene=new T.Scene();scene.background=new T.Color("#20372f");
const cam=new T.OrthographicCamera(-6,6,4,-4,.1,60);cam.position.set(6.0,7.1,10.5);cam.lookAt(0,.25,.15);
scene.add(new T.HemisphereLight(0xe9f4e6,0x33473c,2.25));
const key=new T.DirectionalLight(0xffe2a8,2.15);key.position.set(-3,8,5);scene.add(key);
const fill=new T.DirectionalLight(0x8acbba,1.3);fill.position.set(5,2,-8);scene.add(fill);
const mats={}; const mat=c=>mats[c]||(mats[c]=new T.MeshStandardMaterial({color:c,roughness:.78,metalness:.12}));
function cube(g,x,y,z,a,b,c,p) {
 const o=new T.Mesh(new T.BoxGeometry(a,b,c),mat(p));o.position.set(x,y,z);g.add(o);return o;
}
function cylinder(g,x,y,z,r,h,p,axis="x",n=16){
 const o=new T.Mesh(new T.CylinderGeometry(r,r,h,n),mat(p));o.position.set(x,y,z);
 if(axis==="x")o.rotation.z=Math.PI/2;else if(axis==="z")o.rotation.x=Math.PI/2;
 g.add(o);return o;
}
const room=new T.Group();scene.add(room);
cube(room,0,-.15,.1,11.9,.3,6.6,"#61726a");
cube(room,0,-.37,.1,12,.17,6.7,"#23372f");
cube(room,0,1.08,-2.99,11.9,2.16,.18,"#344c43");
cube(room,0,.13,-2.89,11.9,.22,.05,"#778c72");
for(let x=-5.4;x<6;x+=.9) cube(room,x,.003,.07,.012,.006,6.5,"#51635a");
for(let z=-2.6;z<3.15;z+=.73) cube(room,0,.004,z,11.85,.006,.016,"#4e645c");
for(let x=-5.6;x<5.5;x+=.43){
 cube(room,x,.019,2.8,.26,.01,.065,"#dfbd64");
}
for(let x=-5;x<=5;x+=2){
 cube(room,x,1.83,-2.86,.31,.09,.15,"#cbb77f");
 cube(room,x,1.15,-2.891,.034,2.08,.016,"#48665a");
}
function duct(points,color){
 for(let i=0;i<points.length-1;i++){
  const a=new T.Vector3(...points[i]), b=new T.Vector3(...points[i+1]),v=b.clone().sub(a);
  const pipe=new T.Mesh(new T.CylinderGeometry(.087,.087,v.length(),12),mat(color));
  pipe.position.copy(a.clone().add(b).multiplyScalar(.5));
  pipe.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),v.normalize());room.add(pipe);
  if(i>0){const elbow=new T.Mesh(new T.SphereGeometry(.089,12,8),mat(color));elbow.position.copy(a);room.add(elbow);}
 }
}
duct([[-5.4,1.02,-2.62],[-2.05,1.02,-2.62],[-2.05,1.02,-.67]],"#c68253");
duct([[3.08,.68,-.72],[3.08,.68,-2.02],[-.02,.68,-2.02],[-.02,.68,-.77]],"#75a8a6");
duct([[.35,1.10,-.74],[.35,1.10,-2.58],[5.3,1.10,-2.58]],"#c68253");
for(let x=.85;x<5.3;x+=1.1)cylinder(room,x,1.10,-2.58,.108,.11,"#f2d395");
for(let x=.4;x<3.05;x+=.8)cylinder(room,x,.68,-2.02,.102,.075,"#cae0cd");
const station={
 panel:{x:-4.24,z:.16, title:"Panel kontrol",key:"PANEL",pos:new T.Vector3(-4.20,1.70,-.43)},
 hx:{x:-1.54,z:.15,title:"Probe referensi",key:"HX",pos:new T.Vector3(-1.54,1.75,-.53)},
 pump:{x:1.42,z:.15,title:"Pompa pendingin",key:"POMPA",pos:new T.Vector3(1.42,1.61,-.53)},
 sensor:{x:4.25,z:.10,title:"Pemancar outlet",key:"PEMANCAR",pos:new T.Vector3(4.10,1.7,-.47)}
};
const clickable=[];
function hardware(name,setup){
 const g=new T.Group();g.position.set(station[name].x,0,-.72);g.userData.station=name;scene.add(g);setup(g);
 g.traverse(o=>{if(o.isMesh){o.userData.station=name;clickable.push(o);}});return g;
}
const meterMat=new T.MeshStandardMaterial({color:0x182e21,emissive:0x99b167,emissiveIntensity:.62,roughness:.52});
hardware("panel",g=>{
 cube(g,0,.10,0,1.42,.20,1.05,"#817d5e");
 cube(g,0,.45,0,1.17,.67,.73,"#50665a");
 cube(g,0,.99,-.08,1.15,.63,.54,"#385449");
 const glass=cube(g,0,1.08,.202,.89,.38,.02,"#445e4f");glass.material=meterMat;
 for(let i=0;i<3;i++)cube(g,-.29+i*.22,.708,.22,.08,.07,.036,i===0?"#e09564":"#b3c58d");
});
const probeMat=new T.MeshStandardMaterial({color:0xf3d57c,emissive:0xc38638,emissiveIntensity:.08,roughness:.57});
hardware("hx",g=>{
 cube(g,0,.085,0,2.06,.17,1.13,"#7a8068");
 for(const x of [-.59,.59])cube(g,x,.35,0,.22,.44,.74,"#6f8878");
 cylinder(g,0,.85,0,.45,1.86,"#9ba9a1");
 for(const x of [-.78,.78])cylinder(g,x,.85,0,.50,.11,"#b2bdb2");
 cylinder(g,-.92,.85,0,.34,.09,"#75867d");
 const probe=cube(g,.26,1.42,.31,.18,.36,.14,"#e9c264");probe.material=probeMat;
 cylinder(g,.27,1.28,.31,.052,.25,"#b2c2b6","y");
});
let wheel;
const flowMeterMeshes=[];
hardware("pump",g=>{
 cube(g,0,.09,0,1.76,.18,1.03,"#707963");cylinder(g,-.24,.53,0,.33,.92,"#577b71");cylinder(g,.12,.54,0,.39,.18,"#839a8e");
 cube(g,.59,.68,-.02,.32,.98,.29,"#7d8668");cube(g,.59,1.20,.16,.29,.12,.075,"#dbb578");
 wheel=new T.Group();wheel.position.set(.6,1.06,.245);g.add(wheel);
 for(let i=0;i<4;i++){const blade=cube(wheel,0,0,0,.45,.06,.075,"#c1a45e");blade.rotation.z=i*Math.PI/4;}
 // Separate blue local instrument on the pump, not the pump switch.
 flowMeterMeshes.push(cube(g,-.62,.96,.21,.39,.37,.20,"#397e9e"));
 flowMeterMeshes.push(cube(g,-.62,.99,.32,.30,.19,.025,"#c6e4e8"));
 flowMeterMeshes.push(cube(g,-.62,.82,.32,.11,.055,.025,"#7cc6d8"));
});
for(const part of flowMeterMeshes)part.userData.action="flow-read";
hardware("sensor",g=>{
 cube(g,0,.69,-.07,.17,1.38,.22,"#7b9686");
 cube(g,0,1.13,.16,.58,.58,.27,"#566d60");
 const display=cube(g,0,1.20,.306,.38,.23,.028,"#a2b58e");display.material=meterMat.clone();
 // This is a power light, not a diagnostic. A biased transmitter may still be powered.
 const lamp=new T.MeshStandardMaterial({color:0xc28d59,emissive:0xce7c3c,emissiveIntensity:.7});
 const o=cube(g,0,1.00,.317,.13,.064,.04,"#a88551");o.material=lamp;
});
for(const d of Object.values(station)){
 const marker=new T.Mesh(new T.RingGeometry(.32,.37,28),new T.MeshBasicMaterial({color:0xc8d5ab,side:T.DoubleSide,transparent:true,opacity:.78}));
 marker.rotation.x=-Math.PI/2;marker.position.set(d.x,.026,.66);scene.add(marker);
}
const avatar=new T.Group();scene.add(avatar);avatar.position.set(-4.2,0,.85);
const legs=[cube(avatar,-.11,.125,0,.17,.25,.22,"#354a42"),cube(avatar,.11,.125,0,.17,.25,.22,"#354a42")];
const body=cube(avatar,0,.39,0,.42,.32,.30,"#c0ad6c");
const hat=cube(avatar,0,.68,0,.39,.20,.32,"#edcb79");cube(avatar,0,.62,.115,.33,.05,.18,"#e7bd6f");
const shadow=new T.Mesh(new T.CircleGeometry(.28,22),new T.MeshBasicMaterial({color:0x192c24,transparent:true,opacity:.34}));shadow.rotation.x=-Math.PI/2;shadow.position.set(0,.014,0);scene.add(shadow);
function compare(a,b){return Math.abs(a-b)<.55;}
function nearby(){
 return Object.keys(station).find(n=>compare(avatar.position.x,station[n].x)&&avatar.position.z<1.26)||null;
}
function update(dt){
 const dir=(keys.right?1:0)-(keys.left?1:0);
 if(dir)target=new T.Vector3(T.MathUtils.clamp(avatar.position.x+dir*1.14,-4.84,4.72),0,avatar.position.z);
 let walking=false;
 if(target){
  const v=target.clone().sub(avatar.position);v.y=0;
  const speed=dt*3.7;
  if(v.length()<=speed+.015){avatar.position.x=target.x;avatar.position.z=target.z;target=null;}
  else{v.normalize();avatar.position.addScaledVector(v,speed);face=Math.atan2(v.x,v.z);walking=true;}
 }
 anim+=dt*(walking?12:4);avatar.rotation.y+=Math.sin(face-avatar.rotation.y)*Math.min(1,dt*10);
 legs.forEach((l,i)=>{l.rotation.x=walking?Math.sin(anim+i*Math.PI)*.55:0;l.position.y=.125+(walking?.034*Math.abs(Math.sin(anim+i*Math.PI)):0);});
 body.position.y=.39+(walking?.027*Math.abs(Math.sin(anim)):0);hat.position.y=.68+(walking?.025*Math.abs(Math.sin(anim)):0);
 shadow.position.x=avatar.position.x;shadow.position.z=avatar.position.z;
 loc=nearby();tick(state,dt);wheel.rotation.z+=dt*(1+state.flow)*1.5;
 probeMat.emissiveIntensity=state.sample?.24:.06;
 meterMat.emissive.setHex(indicated(state)>limit?0xe3a56f:0x93b969);
}
function fit(){
 const w=mount.clientWidth,h=mount.clientHeight;if(!w||!h)return;
 const a=w/h,span=Math.max(6.9,11.9/a);
 cam.left=-span*a/2;cam.right=span*a/2;cam.top=span/2;cam.bottom=-span/2;cam.updateProjectionMatrix();graphics.setSize(w,h,false);
}
const screen=new T.Vector3();
function pinLabels(){
 for(const [key,d] of Object.entries(station)){
  const e=$("pin-"+key);screen.copy(d.pos).project(cam);
  e.style.left=((screen.x+1)*50)+"%";e.style.top=((1-screen.y)*50)+"%";e.classList.toggle("near",loc===key);
 }
}
const isMoving=()=>target!==null||keys.left||keys.right;
function walkTo(n){
 if(n===loc&&!isMoving())return;
 target=new T.Vector3(station[n].x,0,.68);
 ui();
}
function engage(n){
 if(n===loc&&!isMoving()){use();return;}
 walkTo(n);
}
// Pins are wayfinding. Only the physical model or explicit action control can operate equipment.
for(const n of Object.keys(station))$("pin-"+n).onclick=()=>walkTo(n);
const ray=new T.Raycaster(), ground=new T.Plane(new T.Vector3(0,1,0),0);
const canvas=graphics.domElement;
const maxTapDrift=8; // CSS pixels: allow slight hand jitter, not a drag.
let down=null;
const isDrag=e=>Math.hypot(e.clientX-down.x,e.clientY-down.y)>maxTapDrift;
function clearTap(e){if(down?.id===e.pointerId)down=null;}
window.addEventListener("pointerdown",e=>{
 if(down&&down.id!==e.pointerId)down=null; // a second contact ends the tap
},true);
canvas.addEventListener("pointerdown",e=>{
 if(e.isPrimary&&e.button===0&&!down)down={id:e.pointerId,x:e.clientX,y:e.clientY};
});
canvas.addEventListener("pointermove",e=>{if(down?.id===e.pointerId&&isDrag(e))down=null;});
for(const type of ["pointercancel","pointerleave","lostpointercapture"])canvas.addEventListener(type,clearTap);
window.addEventListener("blur",()=>{down=null;});
canvas.addEventListener("pointerup",e=>{
 if(down?.id!==e.pointerId)return;
 const tapped=e.isPrimary&&e.button===0&&!isDrag(e);
 down=null;
 if(!tapped)return;
 const rect=canvas.getBoundingClientRect();
 if(e.clientX<rect.left||e.clientX>=rect.right||e.clientY<rect.top||e.clientY>=rect.bottom)return;
 const coords=new T.Vector2((e.clientX-rect.left)/rect.width*2-1,1-(e.clientY-rect.top)/rect.height*2);
 ray.setFromCamera(coords,cam);
 const hit=ray.intersectObjects(clickable,false)[0];
 if(hit){
  const n=hit.object.userData.station;
  if(hit.object.userData.action==="flow-read"){
   if(loc===n&&!isMoving())readFlow();else walkTo(n);
  }else engage(n);
  return;
 }
 const p=new T.Vector3();if(ray.ray.intersectPlane(ground,p)){
  target=new T.Vector3(T.MathUtils.clamp(p.x,-4.84,4.72),0,T.MathUtils.clamp(p.z,.64,2.72));ui();
 }
});
function nudge(dir){target=new T.Vector3(T.MathUtils.clamp(avatar.position.x+dir*1.04,-4.84,4.72),0,.80);ui();}
for(const [id,dir] of [["left",-1],["right",1]]){
 const b=$(id);b.addEventListener("pointerdown",e=>{b.setPointerCapture(e.pointerId);keys[id]=true;nudge(dir);});
 for(const en of ["pointerup","pointercancel","lostpointercapture"])b.addEventListener(en,()=>{keys[id]=false;});
 b.addEventListener("click",e=>{if(e.detail===0)nudge(dir);});
}
const keyMap={ArrowLeft:"left",ArrowRight:"right",a:"left",d:"right"};
addEventListener("keydown",e=>{if(keyMap[e.key]){e.preventDefault();if(!e.repeat){keys[keyMap[e.key]]=true;ui();}} else if(e.key==="e"&&!e.repeat)use();else if(e.key.toLowerCase()==="q"&&!e.repeat)readFlow();});
addEventListener("keyup",e=>{if(keyMap[e.key]){keys[keyMap[e.key]]=false;target=null;ui();}});
function stopWalking(){keys.left=keys.right=false;target=null;}
addEventListener("blur",()=>{stopWalking();ui();});
const fmt=(x,n=1)=>x.toLocaleString("id-ID",{minimumFractionDigits:n,maximumFractionDigits:n});
const say=s=>$("message").textContent=s;
const flowModeLabel=mode=>({restricted:"terhambat",normal:"normal",boost:"uji"})[mode];
function readFlow(){
 if(loc!=="pump"||isMoving()||state.closed)return;
 const r=measureFlow(state);if(!r)return;
 const line="Flowmeter "+fmt(r.kgPerS,2)+" kg/s · mode "+flowModeLabel(r.mode);
 state.log.push(line+" pada "+fmt(r.t,1)+" s.");
 say(line+". Catatan disimpan untuk panel.");
 ui();
}
function use(){
 if(!loc||isMoving()||state.closed)return;
 if(loc==="hx"){
  const r=measure(state);state.log.push("Probe "+fmt(r.actual)+" °C; panel "+fmt(r.shown)+" °C.");
  say("Probe "+fmt(r.actual)+" °C · panel "+fmt(r.shown)+" °C pada saat yang sama.");
 } else if(loc==="pump"){
  pump(state);say("Pompa diubah. Butuh beberapa detik sampai suhu ikut berubah.");
 } else if(loc==="sensor"){
  if(!state.sample){say("Ambil bacaan probe HX dulu sebelum mengganti modul.");return;}
  swap(state);say("Modul uji diganti. Ambil ulang bacaan probe sebelum serah terima.");
 } else{
  if(closeRound(state)){say("Shift beres. Suhu stabil dan pembacaan sudah cocok.");state.log.push("Shift diserahkan setelah pembacaan diverifikasi.");}
  else{
   const feedback={
    "test-mode":"Pompa masih di mode uji. Kembalikan ke mode normal sebelum serah terima.",
    settling:"Bacaan sudah masuk batas. Tunggu hingga stabil selama 2 detik.",
    probe:"Ambil bacaan probe baru di HX selagi kondisi stabil."
   };
   say(feedback[handoverStatus(state)] ?? "Syarat serah terima belum terpenuhi. Cocokkan bacaan panel dan alat di lapangan.");
  }
 }
 ui();
}
const plotX=x=>27+x*269, plotY=y=>8+y*74;
const limitY=plotY(temperatureY(limit));
$("trend-limit").setAttribute("y1",limitY);
$("trend-limit").setAttribute("y2",limitY);
const measurementLine=(label,reading)=>reading
 ? label+" ("+fmt(reading.t,1)+"\u00a0s): probe "+fmt(reading.actual)+"\u00a0°C · panel "+fmt(reading.shown)+"\u00a0°C"
 : label+": belum ada sampel.";
function showInterventionEvidence(){
 const evidence=interventionEvidence(state), box=$("intervention-evidence");
 if(box.hidden!==!evidence)box.hidden=!evidence;
 if(!evidence)return;
 for(const [id,label,reading] of [
  ["intervention-before","Sebelum",evidence.before],
  ["intervention-after","Sesudah",evidence.after]
 ]){
  const node=$(id),line=measurementLine(label,reading);
  if(node.textContent!==line)node.textContent=line;
 }
}
function sampleTiming(r){
 if(r.t<state.changedAt)return " Diambil sebelum tindakan terakhir.";
 if(r.t===state.changedAt)return " Diukur pada detik yang sama dengan tindakan. Ukur ulang.";
 return "";
}
function updateEvidence(){
 const {start,end,points,probe,action}=trendData(state);
 $("trend").setAttribute("points",points.map(({x,y})=>plotX(x)+","+plotY(y)).join(" "));
 $("trend-start").textContent=fmt(start,0)+" s";
 $("trend-end").textContent=fmt(end,0)+" s";
 const marker=$("probe-marker");
 marker.setAttribute("visibility",probe?"visible":"hidden");
 if(probe){marker.setAttribute("cx",plotX(probe.x));marker.setAttribute("cy",plotY(probe.y));}
 const actionMark=$("action-marker");
 actionMark.setAttribute("visibility",action?"visible":"hidden");
 if(action){
  const x=plotX(action.x);
  actionMark.setAttribute("x1",x);actionMark.setAttribute("x2",x);
 }
 const latest=state.lastAction;
 $("trend-action").textContent=latest
  ? latest.label+" pada "+fmt(latest.t,1)+" s"+(action?".":" (di luar grafik).")
  : "Belum ada tindakan pada alat.";
 $("trend-response").textContent=latest
  ? "Indikasi sebelum: "+fmt(latest.before)+"\u00a0°C · sekarang: "+fmt(indicated(state))+"\u00a0°C."
  : "";
 showInterventionEvidence();
 const r=state.sample;
 $("probe-pair").textContent=r
  ? "Probe "+fmt(r.actual)+" °C · panel "+fmt(r.shown)+" °C (saat diukur) · selisih "+fmt(Math.abs(r.shown-r.actual))+" °C"
  : "Belum diukur. Datangi HX untuk mendapat bacaan pembanding.";
 const f=state.flowSample;
 $("flow-pair").textContent=f
  ? fmt(f.kgPerS,2)+" kg/s · mode "+flowModeLabel(f.mode)+" (saat diukur)"
  : "Belum diukur. Datangi flowmeter biru pada pompa.";
 $("flow-state").textContent=f?"Diukur pada "+fmt(f.t,1)+" s simulasi."+(
  flowSampleStatus(state)==="historical"?" Diambil sebelum perubahan pompa terakhir.":" Bukan bacaan langsung."):"";
 $("probe-state").textContent=r ? "Diukur pada "+fmt(r.t,1)+" s simulasi."
  +(sampleTiming(r)||(!probe?" Di luar grafik 20 detik.":"")) : "";
}
function ui(){
 const a=loc?station[loc]:null;
 $("place").textContent=a?a.key:"LORONG OPERASI";
 $("eyebrow").textContent=(a?a.key:"LORONG")+" / SHIFT "+String(round).padStart(2,"0");
 $("tool-title").textContent=a?a.title:"Dekati alat untuk berinteraksi";
 const detail={panel:"Target latihan: suhu outlet stabil ≤ "+fmt(limit)+" °C, aliran mendekati 2,00 kg/s pada mode normal, dan probe baru cocok.",hx:"Tekan alat kuning untuk membandingkan suhu probe dengan angka panel.",pump:"Aliran dingin "+fmt(state.flow,2)+" kg/s · mode "+flowModeLabel(state.mode)+". Ketuk flowmeter biru untuk mencatatnya.",sensor:state.sample?"Selisih probe dan panel saat diukur: "+fmt(Math.abs(state.sample.shown-state.sample.actual))+" °C."+sampleTiming(state.sample):"Butuh bacaan probe pembanding dari HX."};
 $("tool-detail").textContent=loc?detail[loc]:"Ketuk area lantai atau tekan tombol jalan.";
 const actions={panel:"Serahkan shift",hx:"Pasang probe / ukur",pump:state.mode==="restricted"?"Pulihkan aliran normal":state.mode==="boost"?"Kembalikan ke normal":"Naikkan aliran uji",sensor:"Ganti modul pemancar"};
 const u=$("use");const moving=isMoving();u.textContent=state.closed?"Shift selesai":moving?"Sedang berjalan…":actions[loc]||"Belum dekat alat";u.disabled=!loc||moving||state.closed;
 const flowRead=$("flow-read");flowRead.hidden=loc!=="pump";flowRead.disabled=moving||state.closed||loc!=="pump";
 // The panel is a physical station. Its clock and history continue in the
 // model while the operator walks; neither live telemetry nor the panel's
 // evidence view should be visible away from it (including in transit).
 const atPanel=loc==="panel"&&!moving;
 const panelView=$("panel-view"),panelAway=$("panel-away");
 if(panelView.hidden===atPanel)panelView.hidden=!atPanel;
 if(panelAway.hidden!==atPanel)panelAway.hidden=atPanel;
 const alarm=$("alarm");
 if(atPanel){
  $("temp").textContent=fmt(indicated(state))+" °C";
  const ok=indicated(state)<=limit;
  alarm.textContent=state.closed?"SHIFT SELESAI":ok?"OUTLET DALAM BATAS":"SUHU OUTLET TINGGI";
  alarm.classList.toggle("ok",ok);
  updateEvidence();
  $("trend").setAttribute("stroke",ok?"#dfef9e":"#efad78");
 }else{
  alarm.textContent=state.closed?"SHIFT SELESAI":"LIHAT PANEL";
  const awayDetail=$("panel-away-detail");
  const message=state.closed?"Shift sudah selesai. Kembali ke panel untuk meninjau catatan akhir.":"Simulasi dan tren tetap berjalan. Kembali ke panel untuk melihat respons outlet dan catatan pengukuran.";
  if(awayDetail.textContent!==message)awayDetail.textContent=message;
  alarm.classList.remove("ok");
 }
 alarm.classList.toggle("away",!atPanel);
 const logs=state.log.slice(-6);
 const k=logs.join("|");if(k!==logKey){logKey=k;$("log").replaceChildren(...(logs.length?logs:["Belum ada tindakan."]).map(s=>{const l=document.createElement("li");l.textContent=s;return l;}));}
}
$("use").onclick=use;
$("flow-read").onclick=readFlow;
$("return-panel").onclick=()=>walkTo("panel");
$("new").onclick=()=>{round++;state=create(round%2?"flow":"sensor");avatar.position.set(-4.2,0,.85);stopWalking();logKey=".";say("Shift berikutnya. Gejalanya bisa sama, penyebabnya belum tentu.");loc=nearby();ui();};
$("new").disabled=false;
$("game").hidden=false;$("startup").hidden=true;
fit();window.addEventListener("resize",fit);loc=nearby();ui();
function frame(ms){
 const d=last?Math.min(.05,(ms-last)/1000):0;last=ms;update(d);pinLabels();graphics.render(scene,cam);
 if(ms-priorRead>130){ui();priorRead=ms;}
 requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
