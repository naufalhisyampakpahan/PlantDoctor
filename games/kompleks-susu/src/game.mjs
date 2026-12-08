import {serviceStations} from './dairy-service-floor.mjs';
import {dairyFloor,dairyStations,floorZ} from "./dairy-floor.mjs";
import {makeDairyUI} from "./dairy-ui.mjs";
import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import hxAsset from "../art/HX-04.glb";
import fieldAsset from "../art/Field-machinery.glb";
import {create,probe,probeValue,hold,pump,swap,conditionFeed,toggleRoute,toggleRate,tick,indicated,limit,closeRound,handoverBlock,faults} from "./model.mjs";
import { ports, routes, routePoints } from "./piping.mjs";
import { shiftLesson } from "./shift-lesson.mjs";
import { processAudio } from "./process-audio.mjs";
import { channels, windowFor, chartPoint, eventMarks } from "./trends.mjs";
const $=id=>document.getElementById(id),mount=$("world");
let dairyMode=false;
let menuOpen=false,menuDirty=true,menuAssetKey="",started=false;
const options=new URLSearchParams(location.search), desktop=options.get("desktop")==="1", qa=options.get("qa")==="1";
if(desktop){
 document.documentElement.classList.add("desktop");
 document.querySelector(".help").textContent="WASD jalan · klik untuk bidik · E pakai alat · H simpan HOLD · Esc lepas mouse · P jeda";
}
const plantAudio=processAudio();
let soundEnabled=true;
try{soundEnabled=localStorage.getItem("plantdoctor-audio")!=="off";}catch{}
plantAudio.setEnabled(soundEnabled);
function showAudioSetting(){
 $("menu-audio").setAttribute("aria-pressed",String(soundEnabled));
 $("menu-audio-status").textContent=soundEnabled?"Nyala":"Senyap";
}
function syncAudio(){plantAudio.setActive(!menuOpen&&!document.hidden&&!(dairyMode?dairy.state.closed:state.closed));}
function updateAudio(){
 const dx=(dairyMode?1.9:2.58)-loc.x,dz=(dairyMode?floorZ-1.5:-.73)-loc.z,d=Math.hypot(dx,dz);
 plantAudio.update({flow:dairyMode?2:state.flow,silent:dairyMode&&dairy.state.jam,distance:d,right:(dx*Math.cos(yaw)-dz*Math.sin(yaw))/Math.max(d,.001),alarm:dairyMode?dairy.state.forced:indicated(state)>limit});
}
function audioGesture(){void plantAudio.unlock();}
addEventListener("pagehide",event=>{if(!event.persisted)plantAudio.dispose();});
document.addEventListener("visibilitychange",syncAudio);
const fmt=(x,n=1)=>x.toLocaleString("id-ID",{minimumFractionDigits:n,maximumFractionDigits:n});
let state=create(),round=0,probeFrozen=null,aim=null,previous=0,dashboardTick=0,heldLog="",yaw=desktop?-.66:0,pitch=-.035;
const loc=new T.Vector3(desktop?-5.49:-5.0,1.55,desktop?3.81:2.05), look=new T.Vector3(), registered=[];
let renderer;
try { renderer=new T.WebGLRenderer({antialias:true,powerPreference:"low-power"}); }
catch(e) { $("startup").textContent="WebGL 2 tidak aktif. Coba perbarui driver grafis, lalu buka ulang PlantDoctor.";throw e; }
renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.5));renderer.outputColorSpace=T.SRGBColorSpace;
renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.18;
renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap;renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=true;mount.prepend(renderer.domElement);
renderer.domElement.setAttribute("aria-label","Lantai ruang pabrik. Geser untuk melihat.");
renderer.domElement.addEventListener("webglcontextlost",event=>{event.preventDefault();$("startup").hidden=false;$("startup").textContent="Grafis terputus. Muat ulang halaman untuk kembali bermain."});
const scene=new T.Scene();scene.background=new T.Color("#293d41");scene.fog=new T.Fog("#293d41",11,23);
const camera=new T.PerspectiveCamera(61,1,.055,36);camera.rotation.order="YXZ";
const hemi=new T.HemisphereLight(0xbfdaee,0x46505a,1.18);scene.add(hemi);
const sun=new T.DirectionalLight(0xffdec0,2.75);sun.position.set(-4.3,3.63,4.9);sun.target.position.set(.75,.62,-.77);
sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);sun.shadow.camera.left=-9;sun.shadow.camera.right=9;
sun.shadow.camera.top=6;sun.shadow.camera.bottom=-6;sun.shadow.camera.far=22;
sun.shadow.normalBias=.022;sun.shadow.bias=-.0001;
scene.add(sun,sun.target);
const fill=new T.DirectionalLight(0xa9ceef,1.64);fill.position.set(5,3,-4);scene.add(fill);
const world=new T.Group();scene.add(world);
const mats=new Map(),solids=[],colliders=[];
const makeMat=c=>{if(!mats.has(c))mats.set(c,new T.MeshStandardMaterial({color:c,roughness:.76,metalness:.1}));return mats.get(c);};
function mesh(geometry,x,y,z,c,tag=null){
 const o=new T.Mesh(geometry,typeof c==="string"?makeMat(c):c);o.position.set(x,y,z);o.receiveShadow=o.material.isMeshStandardMaterial;
 if(tag)o.userData.machine=tag;
 world.add(o);solids.push(o);return o;
}
function staticAsset(asset){
 // Merge only compatible, unanimated geometry. Gameplay uses its separate hulls.
 asset.updateMatrixWorld(true);
 const bins=new Map(), meshNodes=[];
 asset.traverse(o=>{if(o.isMesh)meshNodes.push(o);});
 if(meshNodes.some(m=>m.isSkinnedMesh||Array.isArray(m.material)||m.morphTargetInfluences))return asset;
 for(const m of meshNodes){
  const signature=m.material.uuid+"|"+!!m.geometry.index+"|"+Object.keys(m.geometry.attributes).sort().join(",");
  if(!bins.has(signature))bins.set(signature,{material:m.material,nodes:[]});
  bins.get(signature).nodes.push(m);
 }
 const grouped=new T.Group();
 for(const {material,nodes} of bins.values()){
  const geometries=nodes.map(n=>n.geometry.clone().applyMatrix4(n.matrixWorld));
  const merged=mergeGeometries(geometries);
  for(const geometry of geometries)geometry.dispose();
  if(!merged)return asset;
  const mesh=new T.Mesh(merged,material);mesh.castShadow=true;mesh.receiveShadow=true;grouped.add(mesh);
 }
 return grouped;
}
function decorations(geometry,color,positions){
 const instances=new T.InstancedMesh(geometry,makeMat(color),positions.length),matrix=new T.Matrix4();
 positions.forEach(([x,y,z],i)=>instances.setMatrixAt(i,matrix.makeTranslation(x,y,z)));
 instances.computeBoundingSphere();world.add(instances);
}
const cube=(x,y,z,a,b,d,c,tag)=>mesh(new T.BoxGeometry(a,b,d),x,y,z,c,tag);
const housing=(x,y,z,a,b,d,c,r=.027)=>mesh(new RoundedBoxGeometry(a,b,d,2,r),x,y,z,c);
function cylinder(x,y,z,r,h,c,tag=null,axis="y"){
 const o=mesh(new T.CylinderGeometry(r,r,h,22),x,y,z,c,tag);if(axis==="x")o.rotation.z=Math.PI/2;else if(axis==="z")o.rotation.x=Math.PI/2;return o;
}
const plateThemes={
 product:{bg:"#432d22",line:"#dab182",ink:"#fff2d6"},
 cooling:{bg:"#133d40",line:"#95ccc8",ink:"#e6fff7"},
 operator:{bg:"#222e2c",line:"#c1be92",ink:"#fff4d8"},
};
function physicalTag(txt,x,y,z,w=1,theme=null,height=w*.219){
 const cv=document.createElement("canvas");cv.width=512;cv.height=112;const cx=cv.getContext("2d");
 cx.fillStyle=theme?.bg??"#263b34";cx.fillRect(0,0,512,112);cx.strokeStyle=theme?.line??"#acc6a5";cx.lineWidth=8;cx.strokeRect(4,4,504,104);
 cx.textAlign="center";cx.textBaseline="middle";cx.font="bold "+(theme?52:43)+"px monospace";cx.fillStyle=theme?.ink??"#ecedc6";cx.fillText(txt,256,57,478);
 const tx=new T.CanvasTexture(cv);tx.colorSpace=T.SRGBColorSpace;
 const p=new T.Mesh(new T.PlaneGeometry(w,height),new T.MeshBasicMaterial({map:tx}));p.position.set(x,y,z);world.add(p);return p;
}
function pipe(points,color,r=.08){
 const v=points.map(p=>new T.Vector3(...p)),path=new T.CurvePath();
 let prev=v[0];
 for(let i=1;i<v.length-1;i++){
  const middle=v[i],a=v[i-1],b=v[i+1];
  const trim=Math.min(r*2.35,middle.distanceTo(a)*.32,middle.distanceTo(b)*.32);
  const start=middle.clone().lerp(a,trim/middle.distanceTo(a));
  const end=middle.clone().lerp(b,trim/middle.distanceTo(b));
  path.add(new T.LineCurve3(prev,start));
  path.add(new T.QuadraticBezierCurve3(start,middle,end));
  prev=end;
 }
 path.add(new T.LineCurve3(prev,v[v.length-1]));
 return mesh(new T.TubeGeometry(path,Math.max(28,Math.ceil(path.getLength()*22)),r,12,false),0,0,0,color);
}
function alignedCylinder(p,dir,r,length,color,segments=22){
 const o=mesh(new T.CylinderGeometry(r,r,length,segments),...p,color);
 o.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),dir);
 o.castShadow=true;
 return o;
}
function matingFlange({face,out,bore,rim}){
 const center=new T.Vector3(...face),axis=new T.Vector3(...out);
 const u=new T.Vector3().crossVectors(axis,Math.abs(axis.y)>.5?new T.Vector3(1,0,0):new T.Vector3(0,1,0)).normalize();
 const v=new T.Vector3().crossVectors(axis,u);
 const at=d=>center.clone().addScaledVector(axis,d).toArray();
 alignedCylinder(at(.001),axis,rim-.008,.010,"#273337",28);
 alignedCylinder(at(.025),axis,rim,.041,"#67777d",32);
 alignedCylinder(at(.058),axis,bore+.017,.036,"#577079",28);
 for(let n=0;n<4;n++){
  const a=(n+.5)*Math.PI/2;
  const bolt=center.clone().addScaledVector(u,(rim-.020)*Math.cos(a)).addScaledVector(v,(rim-.020)*Math.sin(a));
  for(const d of [-.057,.054])alignedCylinder(bolt.clone().addScaledVector(axis,d).toArray(),axis,.012,.022,"#3b484b",6);
 }
}
// Physical flow decals face the operator's aisle and sit just above the pipe skin.
const arrowShape=new T.Shape();
arrowShape.moveTo(-.17,-.025);arrowShape.lineTo(.035,-.025);arrowShape.lineTo(.035,-.066);
arrowShape.lineTo(.17,0);arrowShape.lineTo(.035,.066);arrowShape.lineTo(.035,.025);
arrowShape.lineTo(-.17,.025);arrowShape.closePath();
const arrowGeo=new T.ShapeGeometry(arrowShape);
function flowDecal(x,y,z,direction,color){
 const a=new T.Mesh(arrowGeo,new T.MeshBasicMaterial({color}));
 a.rotation.z=direction<0?Math.PI:0;a.position.set(x,y,z+.084);world.add(a);
}
function concrete(){
 const canvas=document.createElement("canvas");canvas.width=canvas.height=128;
 const ctx=canvas.getContext("2d"),pixels=ctx.createImageData(128,128);
 let seed=5181;
 for(let i=0;i<pixels.data.length;i+=4){
  seed=(seed*1664525+1013904223)>>>0;const v=147+(seed>>>28)*2;
  pixels.data.set([v,v+2,v+4,255],i);
 }
 ctx.putImageData(pixels,0,0);const map=new T.CanvasTexture(canvas);
 map.colorSpace=T.SRGBColorSpace;map.wrapS=map.wrapT=T.RepeatWrapping;map.repeat.set(10,7);
 return new T.MeshStandardMaterial({color:"#a3a3a0",map,roughness:.91});
}
cube(0,-.13,1.11,15.4,.25,10.2,concrete());
cube(0,2,-3.98,15.4,4,.18,"#687174");
cube(-7.71,2,1.1,.16,4,10.2,"#566164");cube(7.71,2,1.1,.16,4,10.2,"#667477");
cube(0,3.86,1.11,15.4,.18,10.1,"#566267");
cube(0,.20,-3.78,15.2,.39,.12,"#394849");
const fixture=new T.MeshBasicMaterial({color:"#ebf4fa",toneMapped:false});
for(const x of [-5.9,-2.9,.1,3.1,6.1]){
 cube(x,3.71,1.25,.24,.13,8.5,"#34434c");
 cube(x,3.62,.61,.17,.055,1.61,"#647278");
 cube(x,3.584,.61,.125,.02,1.48,fixture);
}
for(const x of [-5.9,.1,6.1]){
 const l=new T.SpotLight(0xd9e8f8,29,6.6,.66,.66,2);
 l.position.set(x,3.53,.65);l.target.position.set(x,.32,-.61);scene.add(l,l.target);
}
for(let j=-7.15;j<7.5;j+=1.9)cube(j,.003,1.1,.012,.006,10.1,"#525a5e");
for(let z=-3.55;z<6;z+=1.92)cube(0,.003,z,15.25,.006,.012,"#525a5e");
cube(0,.006,2.69,14.6,.007,.041,"#d4a850");
decorations(new T.BoxGeometry(.39,.007,.042),"#d4a850",Array.from({length:22},(_,i)=>[-7.15+i*.66,.007,3.96]));
for(let x=-6.7;x<7;x+=2.25){
 cube(x,2,-3.85,.13,4,.12,"#434f55");
 cube(x,2.68,-3.78,.23,.08,.15,"#626f72");
}
decorations(new T.BoxGeometry(.023,1.08,.026),"#778083",Array.from({length:55},(_,i)=>[-7.3+i*.27,1.08,-3.875]));
// Back-of-house landmarks: a framed maintenance shutter and a glazed control-room bay.
cube(5.69,1.36,-3.76,2.45,2.72,.18,"#3d4950");
cube(5.69,1.30,-3.65,2.18,2.52,.075,"#5d686a");
decorations(new T.BoxGeometry(2.13,.021,.021),"#3f4c50",Array.from({length:18},(_,i)=>[5.69,.11+i*.14,-3.599]));
cube(5.69,2.76,-3.61,2.50,.13,.19,"#37464e");
physicalTag("AKSES SERVIS",5.69,3.11,-3.61,1.28);
cube(-4.48,2.46,-3.83,3.86,1.34,.11,"#35424b");
cube(-4.48,2.45,-3.751,3.58,1.08,.032,"#778b91");
cube(-4.48,2.45,-3.725,3.46,.92,.024,"#3e6877");
for(const x of [-6.15,-5.33,-4.48,-3.62,-2.79])cube(x,2.45,-3.691,.065,1.04,.038,"#52676c");
cube(-4.48,2.47,-3.691,3.48,.044,.039,"#52676c");
physicalTag("POS OPERATOR",-4.48,3.38,-3.70,1.24);
// Conduit behind the equipment: black cable ladder and fused entry loops.
cube(.10,3.27,-3.54,9.10,.082,.20,"#313d42");
decorations(new T.BoxGeometry(.030,.09,.25),"#526267",Array.from({length:28},(_,i)=>[-4.25+i*.32,3.27,-3.54]));
for(const x of [-2.85,.11,4.25]){
 cube(x,2.78,-3.59,.061,.91,.075,"#37464b");
 cube(x,2.34,-3.575,.25,.20,.09,"#59696d");
}
// The aisle leads to a clearly framed utility door, not a blank end wall.
cube(7.57,1.21,.62,.115,2.43,1.84,"#273a43");
cube(7.493,1.11,.62,.038,2.18,1.58,"#47646c");
cube(7.464,1.69,.62,.020,.49,.78,"#253d48");
cube(7.447,1.69,.62,.012,.43,.72,"#638291");
cube(7.439,1.06,.98,.028,.106,.34,"#b1986d");
cube(7.531,.06,.62,.28,.084,1.92,"#585b57");
cube(7.565,2.60,.62,.112,.23,1.02,"#35414b");
physicalTag("RUANG UTILITAS",7.501,2.60,.62,.91).rotation.y=-Math.PI/2;
cube(7.556,2.83,.62,.14,.098,.28,fixture);
cube(7.546,2.94,1.79,.087,.075,3.10,"#445258");
cube(7.546,2.76,.62,.087,.36,.061,"#445258");
for(const x of [-2.85,.03,2.60,6.04]){
 cube(x,.008,-.62,x===.03?2.50:1.68,.017,1.62,"#465359");
}
decorations(new T.BoxGeometry(.06,.003,.13),"#b19b6b",Array.from({length:16},(_,i)=>[-1.14+i*.15,.019,.188]));
const shadowMap=document.createElement("canvas");shadowMap.width=shadowMap.height=64;
const shadowCtx=shadowMap.getContext("2d"),fade=shadowCtx.createRadialGradient(32,32,2,32,32,32);
fade.addColorStop(0,"rgba(8,14,18,.66)");fade.addColorStop(.45,"rgba(8,14,18,.46)");fade.addColorStop(1,"rgba(8,14,18,0)");
shadowCtx.fillStyle=fade;shadowCtx.fillRect(0,0,64,64);
const shadowMaterial=new T.MeshBasicMaterial({map:new T.CanvasTexture(shadowMap),transparent:true,depthWrite:false});
for(const [x,z,w,d] of [[-5.05,-.62,2.5,1.6],[-2.85,-.62,2.2,2.2],[-.02,-.71,2.9,1.7],[2.55,-.56,2.1,1.5],[6,-.66,2.2,2.2]]){
 const shadow=new T.Mesh(new T.PlaneGeometry(w,d),shadowMaterial);
 shadow.position.set(x,.010,z);shadow.rotation.x=-Math.PI/2;world.add(shadow);
}
function sign(tag,x,y,z){physicalTag(tag,x,y,z,1.04);}
const sites={
 panel:{x:-5.05,z:-.05,label:"PANEL · SERAH TERIMA",action:"Serahkan shift"},
 feed:{x:-2.85,z:-.20,label:"TK-01 · UMPAN",action:"Pulihkan suhu umpan"},
 outlet:{x:.62,z:-.18,label:"HX-04 · PORT PRODUK",action:"Pasang probe · produk"},
 return:{x:-.61,z:-.21,label:"HX-04 · PORT BALIK",action:"Pasang probe · balik"},
 pump:{x:2.55,z:-.10,label:"P-04 · POMPA PENDINGIN",action:"Ubah mode pompa"},
 sensor:{x:4.25,z:-.12,label:"TT-04 · SUHU OUTLET",action:"Ganti modul referensi"},
 rate:{x:-1.70,z:-.10,label:"FC-01 · LAJU UMPAN",action:"Ubah laju umpan · FC-01"},
 divert:{x:5.08,z:-.08,label:"XV-07 · PENGALIHAN",action:"Pindah jalur produk · XV-07"},
 product:{x:6.0,z:-.31,label:"TK-02 · HASIL",action:"Baca level tangki hasil"},
};
function control(x,y,z,c,n,w=.24,h=.19){
 const rounded=["outlet","return","feed","pump","rate","divert"].includes(n);
 const o=rounded?cylinder(x,y,z,w*.48,.145,c,n,"z"):cube(x,y,z,w,h,.105,c,n);
 if(["feed","pump","rate","divert"].includes(n)){
  const collar=new T.Mesh(new T.TorusGeometry(w*.41,.018,8,28),makeMat("#3e494e"));collar.position.set(x,y,z+.074);world.add(collar);
  const line=new T.Mesh(new T.BoxGeometry(.032,.105,.014),makeMat("#43525a"));line.position.set(x,y,z+.077);world.add(line);
 }
 registered.push(o);return o;
}
const meterCanvas=document.createElement("canvas");meterCanvas.width=512;meterCanvas.height=256;
const meterCtx=meterCanvas.getContext("2d");
const meterTex=new T.CanvasTexture(meterCanvas);meterTex.colorSpace=T.SRGBColorSpace;
const faceMat=new T.MeshBasicMaterial({map:meterTex});
housing(-5.05,.625,-.64,1.53,1.25,.72,"#35474e",.038).castShadow=true;
housing(-5.05,.069,-.64,1.61,.11,.77,"#27373e",.016);
housing(-5.05,.65,-.264,1.42,1.03,.051,"#526267",.023);
cube(-5.612,.72,-.228,.04,.29,.048,"#283a40");
for(let n=0;n<5;n++)cube(-4.78,.332+n*.043,-.229,.415,.017,.014,"#24363c");
for(const dx of [-.64,.64])for(const dy of [-.451,.451])cylinder(-5.05+dx,.65+dy,-.23,.014,.018,"#879297",null,"z");
housing(-5.05,1.627,-.635,1.58,.797,.441,"#354a54",.055).castShadow=true;
housing(-5.05,1.66,-.417,1.50,.716,.049,"#1a2a30",.025);
mesh(new T.PlaneGeometry(1.35,.633),-5.05,1.664,-.390,faceMat,"panel");
housing(-5.05,1.202,-.280,.56,.15,.092,"#21343c",.012);
const panelButton=housing(-5.05,1.203,-.221,.49,.083,.044,"#6c866e",.016);
panelButton.userData.machine="panel";registered.push(panelButton);
physicalTag("SERAHKAN SHIFT",-5.05,1.203,-.197,.359);
const panelLed=new T.MeshBasicMaterial({color:"#e6a961"});
cylinder(-4.459,1.20,-.25,.031,.055,"#1b2e35",null,"z");
cylinder(-4.459,1.20,-.214,.018,.023,panelLed,null,"z");
physicalTag("PANEL OPERATOR",-5.05,2.105,-.421,.63);
cube(-5.05,2.105,-.441,.65,.146,.033,"#43545d");
const tanksFirst=solids.length;
cylinder(-2.85,1.04,-.65,.72,2.08,"#8c9d90");cylinder(-2.85,2.07,-.65,.74,.14,"#b4c5ac");
cylinder(6,1.02,-.69,.7,2.04,"#a0b6a8");cylinder(6,2.06,-.69,.72,.12,"#b9cabb");
for(const x of [-2.85,6]){
 cylinder(x,.13,-.66,.77,.22,"#435d50");cylinder(x,1.66,-.66,.735,.07,"#a0abb1");
 cylinder(x,2.18,-.65,.17,.12,"#789296");
 cylinder(x,2.32,-.65,.074,.22,"#718c92");
}
const tankProxies=solids.slice(tanksFirst);
const levelIndicators=[];
const levelScaleBg=makeMat("#233132"),levelMarker=makeMat("#b46750");
for(const [x,tag,y,z] of [[-2.85,"TK-01  UMPAN",1.45,.16],[6,"TK-02  HASIL",1.47,.10]]){
 housing(x,1.772,.020,.62,.157,.09,"#495c61",.015);
 physicalTag(tag,x,1.772,.067,.60);
 const instrument=x<0?"feed":"product";
 const bodyZ=z-.140;
 housing(x,y,bodyZ,.355,.275,.17,"#53656a",.027).castShadow=true;
 if(instrument==="feed"){
  control(x,y,z,"#cba870",instrument,.236,.25);
  physicalTag("SUHU UMPAN",x,y-.176,bodyZ+.088,.32);
  housing(x,y-.176,bodyZ+.073,.337,.076,.024,"#405157",.007);
 }else{
  const display=control(x,y,z,"#293f47",instrument,.249,.191);
  const cv=document.createElement("canvas");cv.width=256;cv.height=144;
  const tex=new T.CanvasTexture(cv);tex.colorSpace=T.SRGBColorSpace;
  const view=new T.Mesh(new T.PlaneGeometry(.219,.123),new T.MeshBasicMaterial({map:tex,toneMapped:false}));
  view.position.set(x,y,z+.054);world.add(view);
  levelIndicators.display={cv,tex,last:""};
 }
 const gx=x-.525;
 cube(gx,1.13,.233,.069,.86,.018,levelScaleBg);
 const scales=[];
 for(let i=0;i<=10;i++)scales.push([gx+.021,.72+i*.082,.245]);
 decorations(new T.BoxGeometry(.019,.008,.003),"#d3d0b4",scales);
 const column=cube(gx-.014,1.13,.246,.025,1,.010,levelMarker);
 levelIndicators.push({column,key:instrument==="feed"?"feedLevel":"productLevel"});
}
function renderLevels(){
 for(const {column,key} of levelIndicators){
  const bar=Math.max(.004,Math.min(1,state[key]/100)*.819);
  column.position.y=.72+bar/2;column.scale.y=bar;
 }
 const lcd=levelIndicators.display,text=fmt(state.productLevel)+"%";
 if(lcd.last===text)return;lcd.last=text;
 const c=lcd.cv.getContext("2d");c.fillStyle="#142b2b";c.fillRect(0,0,256,144);
 c.fillStyle="#accbb7";c.font="bold 25px monospace";c.fillText("LEVEL HASIL",15,36);
 c.fillStyle="#e0eebc";c.font="bold 54px monospace";c.fillText(text,13,103);
 lcd.tex.needsUpdate=true;
}
const hxFirst=solids.length;
cylinder(-.02,1.12,-.77,.53,1.96,"#81a2a7",null,"x");
// Flange rims and fasteners are placed around the shell; the working probe stays unobstructed.
for(const x of [-.976,.944]){
 for(let a=0;a<Math.PI*2;a+=Math.PI/4){
  cylinder(x,1.12+Math.cos(a)*.494,-.77+Math.sin(a)*.494,.035,.05,"#334751",null,"x");
 }
}
for(const x of [-.50,.43])cylinder(x,1.12,-.77,.543,.095,"#476471",null,"x");
for(const x of [-.91,.88])cylinder(x,1.12,-.77,.57,.12,"#becab2",null,"x");
for(const x of [-.59,.57])cube(x,.31,-.73,.25,.62,.59,"#627d6b");
const hxProxies=solids.slice(hxFirst);
new GLTFLoader().load(hxAsset,({scene:asset})=>{
 const model=staticAsset(asset);model.name="HX-04 Blender assembly";
 model.position.set(-.02,1.12,-.77);world.add(model);renderer.shadowMap.needsUpdate=true;
 // Render the shaped asset, while keeping the original raycast hull for stable interaction.
 for(const hull of hxProxies)hull.visible=false;
 document.documentElement.dataset.hxMesh="ready";
},undefined,err=>{document.documentElement.dataset.hxMesh="fallback";console.warn("HX asset fallback",err);});
cube(-.02,1.73,-.545,.106,.265,.078,"#37474e");
physicalTag("HX-04",-.02,1.852,-.493,.49);
cube(-.02,1.852,-.515,.51,.118,.035,"#43555a");
for(const [x,key,label,color] of [[.62,"outlet","PRODUK","#d7ad6b"],[-.61,"return","BALIK","#7db7ab"]]){
 housing(x,1.47,-.128,.341,.405,.167,"#4b6067",.022).castShadow=true;
 // Standoffs bridge the probe enclosure back to the exchanger saddle.
 for(const y of [1.335,1.615])cube(x,y,-.228,.061,.065,.28,"#41565e");
 cylinder(x,1.39,-.066,.151,.057,"#293c44",null,"z");
 const socket=control(x,1.39,.016,color,key,.27,.27);
 socket.geometry.dispose();socket.geometry=new T.CylinderGeometry(.115,.115,.146,24).rotateX(Math.PI/2);
 cylinder(x,1.39,.092,.073,.043,"#687b81",key,"z");
 cylinder(x,1.39,.117,.044,.013,"#293b44",key,"z");
 cylinder(x,1.39,.124,.020,.006,"#c8d1b9",key,"z");
 physicalTag(label,x,1.575,-.041,.30,key==="outlet"?plateThemes.product:plateThemes.cooling,.075);
}
// The same clip-on thermometer is carried between the two sample ports.
const clip=new T.Group();clip.visible=false;world.add(clip);
function clipPart(geometry,x,y,z,material){
 const o=new T.Mesh(geometry,typeof material==="string"?makeMat(material):material);
 o.position.set(x,y,z);clip.add(o);return o;
}
clipPart(new T.BoxGeometry(.17,.105,.079),0,-.055,.107,"#243e42");
clipPart(new T.BoxGeometry(.155,.100,.078),0,.035,.106,"#344b4f");
clipPart(new T.CylinderGeometry(.026,.026,.093,16),0,.095,.069,"#c7c8a6").rotation.x=Math.PI/2;
const clipScreen=document.createElement("canvas");clipScreen.width=220;clipScreen.height=112;
const clipCtx=clipScreen.getContext("2d"),clipTex=new T.CanvasTexture(clipScreen);clipTex.colorSpace=T.SRGBColorSpace;
clipPart(new T.PlaneGeometry(.144,.073),0,.034,.146,new T.MeshBasicMaterial({map:clipTex,toneMapped:false}));
let clipKey="";
function renderClip(){
 const port=state.scan?.port;clip.visible=!!port;
 mount.dataset.probe=port?(probeFrozen?"held":"live"):"none";
 if(!port)return;
 clip.position.set(port==="outlet"?.62:-.61,1.39,.048);
 const value=fmt(probeFrozen?.actual??probeValue(state,port));
 const label=probeFrozen?"HOLD":"LIVE",key=label+value;
 if(key===clipKey)return;clipKey=key;
 clipCtx.fillStyle="#112b2a";clipCtx.fillRect(0,0,220,112);
 clipCtx.fillStyle=probeFrozen?"#f2d798":"#acdac7";clipCtx.font="bold 21px monospace";clipCtx.fillText(label,10,24);
 clipCtx.fillStyle="#f0faeb";clipCtx.font="bold 47px monospace";clipCtx.fillText(value+"°C",9,85);
 clipTex.needsUpdate=true;
}
const pumpFirst=solids.length;
cylinder(2.55,.60,-.57,.43,1.0,"#6c8e82",null,"x");
cube(2.55,.095,-.57,1.32,.19,.82,"#5b6168");
for(let x=2.17;x<2.99;x+=.15)cylinder(x,.60,-.57,.444,.045,"#365567",null,"x");
cube(2.55,1.03,-.39,.47,.94,.32,"#718474");
const pumpProxies=solids.slice(pumpFirst);
new GLTFLoader().load(fieldAsset,({scene:asset})=>{
 const model=staticAsset(asset);model.name="TK-01 TK-02 P-04 Blender assemblies";world.add(model);renderer.shadowMap.needsUpdate=true;
 for(const hull of [...tankProxies,...pumpProxies])hull.visible=false;
 document.documentElement.dataset.fieldMesh="ready";
},undefined,err=>{document.documentElement.dataset.fieldMesh="fallback";console.warn("Field asset fallback",err);});
control(2.55,1.39,-.09,"#e2b677","pump",.33,.37);
cube(2.55,1.645,-.153,.55,.142,.047,"#435863");physicalTag("P-04 DINGIN",2.55,1.645,-.126,.53);
pipe([[2.48,1.19,-.30],[2.48,.21,-.30],[2.48,.21,-.49],[2.31,.21,-.49],[2.31,.81,-.49],[2.31,.81,-.638]],"#343e40",.015);
// TT-04 is an instrument on a separate stand, with a live local display.
cube(4.25,.04,-.63,.32,.075,.27,"#48565b").castShadow=true;
cube(4.25,.69,-.63,.089,1.28,.098,"#55666a").castShadow=true;
cube(4.25,1.42,-.58,.33,.31,.245,"#58686b").castShadow=true;
cylinder(4.25,1.44,-.425,.174,.102,"#344a51",null,"z").castShadow=true;
const transmitter=control(4.25,1.43,-.37,"#273b42","sensor",.36,.31);
transmitter.geometry.dispose();
transmitter.geometry=new T.CylinderGeometry(.152,.152,.105,40).rotateX(Math.PI/2);
transmitter.castShadow=true;
const ttCanvas=document.createElement("canvas");ttCanvas.width=256;ttCanvas.height=144;
const ttCtx=ttCanvas.getContext("2d"),ttTex=new T.CanvasTexture(ttCanvas);
ttTex.colorSpace=T.SRGBColorSpace;
const ttScreen=new T.Mesh(new T.PlaneGeometry(.239,.135),new T.MeshBasicMaterial({map:ttTex,toneMapped:false}));
ttScreen.position.set(4.25,1.44,-.316);world.add(ttScreen);
cube(4.25,1.65,-.47,.35,.10,.032,"#435863");physicalTag("TT-04",4.25,1.65,-.452,.34);
let ttLast="";
function renderTransmitter(raw,ok){
 const text=fmt(raw)+"°C";if(text===ttLast)return;ttLast=text;
 ttCtx.fillStyle="#182e30";ttCtx.fillRect(0,0,256,144);
 ttCtx.lineWidth=5;ttCtx.strokeStyle="#536b60";ttCtx.strokeRect(3,3,250,138);
 ttCtx.fillStyle="#b8c7b6";ttCtx.font="bold 23px monospace";ttCtx.fillText("OUTLET",18,37);
 ttCtx.fillStyle=ok?"#d4ebba":"#f3ca86";ttCtx.font="bold 52px monospace";ttCtx.fillText(text,15,101);
 ttTex.needsUpdate=true;
}
// Blender machine faces and the game spools share the same center/normal contract.
const pipeMaterials={
 product:new T.MeshStandardMaterial({color:"#aa7652",metalness:.41,roughness:.47}),
 cooling:new T.MeshStandardMaterial({color:"#70a6a0",metalness:.37,roughness:.48}),
 return:new T.MeshStandardMaterial({color:"#618d8a",metalness:.37,roughness:.54}),
};
for(const route of routes){
 const o=pipe(routePoints(route),pipeMaterials[route.kind],.08);
 o.name=route.id;o.castShadow=true;
}
for(const port of Object.values(ports))matingFlange(port);
for(const x of [1.5,3.22,4.92]){
 for(const z of [-2.02,-1.64])cube(x,3.03,z,.033,1.275,.033,"#54676a");
 cube(x,2.408,-1.83,.13,.047,.46,"#66767a");
}
for(const [x,label] of [[.49,"CLG · BALIK"],[3.78,null]]){
 alignedCylinder([x,1.36,-3.845],new T.Vector3(0,0,1),.172,.105,"#37484e",32);
 alignedCylinder([x,1.36,-3.783],new T.Vector3(0,0,1),.117,.029,"#79888c",32);
 if(label)physicalTag(label,x,1.65,-3.64,1.02,plateThemes.cooling,.158);
}
// The suction elbow is carried from the floor, not hanging entirely off the pump.
cube(3.78,.248,-.95,.08,.48,.08,"#485b62").castShadow=true;
cube(3.78,.034,-.95,.22,.065,.20,"#485b62");
cube(3.78,.472,-.95,.19,.049,.17,"#66777b");
for(const x of [3.08,4.65])flowDecal(x,2.51,-1.83,1,"#fff3d0");
flowDecal(1.55,.61,-2.17,-1,"#e2fff5");
// These service plates name the pipes and give flow direction without a color-only cue.
function flowPlate(txt,x,y,z,w,theme){
 const backing=new T.Mesh(new T.BoxGeometry(w+.022,.151,.026),makeMat("#425255"));
 backing.position.set(x,y,z-.013);world.add(backing);
 physicalTag(txt,x,y,z+.002,w,theme,.128);
}
flowPlate("PROD → XV-07",2.08,2.51,-1.742,1.28,plateThemes.product);
flowPlate("PROD → TK-02",5.53,2.51,-1.742,.70,plateThemes.product);
flowPlate("← CLG KE HX-04",1.06,.61,-2.082,.85,plateThemes.cooling);
flowPlate("CLG · DARI UTILITAS",3.78,1.745,-3.64,1.19,plateThemes.cooling);
const aislePlacards=[[-5.05,"PANEL"],[-2.85,"TK-01 · UMPAN"],[.02,"HX-04 · UKUR"],[2.58,"P-04 · PENDINGIN"],[5.55,"XV-07 / TK-02"]];
for(const [x,label] of aislePlacards){
 const p=physicalTag(label,x,.014,1.64,1.31,plateThemes.operator,.225);
 p.rotation.x=-Math.PI/2;
}
function pumpBadge(txt,x,y,z,w){
 cube(x,y,z-.012,w+.015,.221*w+.010,.022,"#324e50");
 physicalTag(txt,x,y,z+.001,w);
}
pumpBadge("HISAP",3.50,.57,-.645,.20);
pumpBadge("KELUAR",2.90,1.295,-.726,.25);
pipe([[.62,1.39,-.045],[.62,1.39,-.20],[1.07,1.39,-.20],[1.07,1.39,-1.32],[.856,1.39,-1.32],[.856,1.12,-1.32]],"#b88d67",.024);
pipe([[-.61,1.39,-.045],[-.61,1.39,-.24],[-.61,.62,-.86],[-.61,.62,-1.52],[-.14,.62,-1.52]],"#82b7ac",.024);
pipe([[4.25,1.25,-.63],[4.25,1.25,-1.37],[4.25,2.51,-1.37],[4.25,2.51,-1.83]],"#53696d",.016);
// Separate local selectors; the floor controls are wired to their process equipment.
function selector(x,key,label,z=-.13){
 housing(x,.05,z-.10,.31,.09,.30,"#34454b",.013);
 cube(x,.67,z-.10,.091,1.20,.085,"#526068").castShadow=true;
 housing(x,1.39,z-.107,.37,.34,.18,"#455961",.028).castShadow=true;
 control(x,1.39,z+.045,"#c9a571",key,.24,.17);
 cube(x,1.61,z-.06,.40,.124,.049,"#394d52");
 physicalTag(label,x,1.61,z-.034,.382);
 const lamp=new T.MeshBasicMaterial({color:"#99ad85"});
 cylinder(x+.123,1.493,z+.017,.020,.039,lamp,null,"z");
 return lamp;
}
const rateLamp=selector(-1.70,"rate","FC-01 · LAJU");
const routeLamp=selector(5.08,"divert","XV-07 · RUTE");
const routePlate=document.createElement("canvas");routePlate.width=280;routePlate.height=86;
const routeCtx=routePlate.getContext("2d"),routeTex=new T.CanvasTexture(routePlate);
routeTex.colorSpace=T.SRGBColorSpace;
const routeFace=new T.Mesh(new T.PlaneGeometry(.37,.112),new T.MeshBasicMaterial({map:routeTex,toneMapped:false}));
routeFace.position.set(5.08,1.16,-.135);world.add(routeFace);
housing(5.08,1.16,-.178,.397,.137,.077,"#40545b",.018).castShadow=true;
let lastPosition="";
const holdX=6.45,holdZ=-3.0;
const holdProfile=[[.035,.23],[.29,.27],[.46,.38],[.53,.50],[.55,.63],[.55,1.24],[.48,1.42],[.31,1.49],[.02,1.53]].map(([r,y])=>new T.Vector2(r,y));
mesh(new T.LatheGeometry(holdProfile,40),holdX,0,holdZ,new T.MeshStandardMaterial({color:"#63777a",roughness:.5,metalness:.37})).castShadow=true;
for(const [dx,dz] of [[-.37,-.23],[.37,-.23],[0,.38]]){
 cube(holdX+dx,.276,holdZ+dz,.10,.54,.10,"#495958").castShadow=true;
 cube(holdX+dx,.037,holdZ+dz,.21,.066,.20,"#43545a");
}
for(const y of [.59,1.24])cylinder(holdX,y,holdZ,.554,.035,"#748487");
cylinder(holdX,1.53,holdZ,.145,.044,"#53646a");
cylinder(holdX,1.59,holdZ,.101,.115,"#64767b");
physicalTag("TK-03 TAHAN",holdX,1.19,holdZ+.553,.64);
cube(holdX,1.19,holdZ+.522,.66,.157,.057,"#485657");
const holdColor=new T.MeshStandardMaterial({color:"#755e47",metalness:.36,roughness:.54});
pipe([[5.08,2.51,-1.83],[5.08,2.51,holdZ],[holdX,2.51,holdZ],[holdX,1.63,holdZ]],holdColor,.072).castShadow=true;
flowPlate("PROD → TK-03",5.83,2.51,holdZ+.077,.81,plateThemes.product);
housing(5.08,2.51,-1.83,.268,.253,.254,"#5b6766",.036).castShadow=true;
alignedCylinder([5.08,2.51,-2.01],new T.Vector3(0,0,1),.116,.043,"#67777d");
alignedCylinder([holdX,1.655,holdZ],new T.Vector3(0,1,0),.134,.043,"#67777d");
cube(5.76,3.05,holdZ,.038,1.15,.038,"#626f73").castShadow=true;
cube(5.76,2.418,holdZ,.158,.066,.229,"#69797b").castShadow=true;
pipe([[5.08,1.42,-.23],[5.08,1.42,-.43],[5.08,2.74,-.43],[5.08,2.74,-1.83],[5.08,2.64,-1.83]],"#47575c",.017);
pipe([[-1.70,1.31,-.23],[-1.70,1.31,-.43],[-1.70,.32,-.43],[-1.70,.32,-.84],[-2.38,.32,-.84]],"#47575c",.017);
function renderRoute(){
 const diverted=state.route==="hold";
 routeLamp.color.set(diverted?"#e3aa65":"#a5bd8c");
 rateLamp.color.set(state.rate===2?"#a5bd8c":"#e4b670");
 if(lastPosition!==state.route){
  lastPosition=state.route;
  routeCtx.fillStyle="#1b2c2e";routeCtx.fillRect(0,0,280,86);
  routeCtx.strokeStyle="#536964";routeCtx.lineWidth=6;routeCtx.strokeRect(3,3,274,80);
  routeCtx.font="bold 26px monospace";routeCtx.textAlign="center";
  routeCtx.fillStyle=diverted?"#ffd48c":"#cee4bd";
  routeCtx.fillText(diverted?"TK-03 · TAHAN":"TK-02 · HASIL",140,52);
  routeTex.needsUpdate=true;
 }
 holdColor.color.set(diverted?"#ac8054":"#755e47");
 $("mimic-branches").dataset.route=state.route;
 $("route").textContent=diverted?"TK-03 · Tahan":"TK-02 · Hasil";
 $("feed-rate").textContent=fmt(state.rate,2)+" kg/s";
 $("hold-level").textContent=fmt(state.holdLevel,0)+"%";
 $("flow-stopped").hidden=!state.blocked;
}
const hxSolids=[...solids];
let updateDairyFloor,dairySolids=[];
function prepareDairyFloor(){
 const firstNewObject=world.children.length;
 updateDairyFloor=dairyFloor({cube,physicalTag,housing,control,scene,world,renderer,services:dairyMode==="lab"});
 dairySolids=solids.slice(hxSolids.length);
 // Some HX assets finish loading asynchronously, so hide those too without touching dairy geometry.
 const installedDairy=new Set(world.children.slice(firstNewObject));
 for(const o of world.children)if(!installedDairy.has(o))o.visible=false;
 renderer.shadowMap.needsUpdate=renderer.shadowMap.enabled;
 sun.visible=false;fill.intensity=.53;hemi.intensity=.87;
 renderer.toneMappingExposure=1.06;
}
for(const {key,label} of [...dairyStations,...serviceStations])sites[key]={label,action:"Buka panel · E"};
const isClosed=()=>dairyMode?dairy.state.closed:state.closed;
const activeSolids=()=>dairyMode?dairySolids:hxSolids;
const ray=new T.Raycaster();const MAX=1.62;
const reachRay=new T.Raycaster();
function accessible(key){
 const m=registered.find(o=>o.userData.machine===key);if(!m)return false;
 const delta=m.getWorldPosition(new T.Vector3()).sub(camera.position);
 if(delta.length()>MAX+.10)return false;
 const direction=delta.normalize();
 if(camera.getWorldDirection(new T.Vector3()).dot(direction)<.52)return false;
 reachRay.set(camera.position,direction);
 const hit=reachRay.intersectObjects(activeSolids(),false)[0];
 return !!hit&&hit.distance<=MAX&&hit.object.userData.machine===key;
}
function direct(nx=0,ny=0){
 ray.setFromCamera(new T.Vector2(nx,ny),camera);
 const found=ray.intersectObjects(activeSolids(),false)[0];
 if(!found||found.distance>MAX||!found.object.userData.machine)return null;
 return found.object.userData.machine;
}
// Small, occlusion-respecting tolerance for readable desktop targets.
function aimed(){
 const centered=direct();
 if(centered||!desktop)return centered;
 for(const d of [[0,-.08],[0,.07],[-.05,0],[.05,0],[-.04,-.07],[.04,-.07],[0,-.145],[-.065,-.14],[.065,-.14]]){
  const m=direct(...d);if(m)return m;
 }
 return null;
}
const button=$("interact"), keyState=new Set();
if(qa)Object.defineProperty(window,"plantQaPose",{value:()=>({x:loc.x,z:loc.z,yaw,pitch})});
let qaView=null;
if(qa)Object.defineProperty(window,"plantQaView",{value:({at,target})=>{
 qaView={at:new T.Vector3(...at),target:new T.Vector3(...target)};
}});
let dragging=null,joy=null,jx=0,jz=0,tip=$("message");
const say=s=>tip.textContent=s;
function showHandover(){
 const lesson=shiftLesson(state);
 if(lesson){
  $("lesson-heading").textContent=lesson.title;
  $("lesson-evidence").textContent=lesson.evidence;
  $("lesson-takeaway").textContent=lesson.takeaway;
  $("lesson-verified").textContent=lesson.verified;
  $("lesson-route").textContent=lesson.route;
  $("lesson-route").hidden=!lesson.route;
 }
 $("report-offspec").textContent=fmt(state.offSpec,1)+" dtk";
 for(const key of ["accepted","diverted","rejected"])$("report-"+key).textContent=fmt(state.lots[key],1)+" kg";
 $("report-stable").textContent=fmt(state.stable,1)+" dtk";
 $("report-hold").textContent=fmt(state.held.actual)+" / "+fmt(state.held.shown)+" °C";
 const actions=state.events.map(({t,text})=>{
  const item=document.createElement("li"),stamp=document.createElement("time");
  stamp.textContent="+"+fmt(t,1)+" dtk · ";
  item.append(stamp,text);return item;
 });
 if(!actions.length){const item=document.createElement("li");item.textContent="Tidak ada tindakan servis.";actions.push(item);}
 $("report-actions").replaceChildren(...actions);
 $("handover").hidden=false;
 if(document.pointerLockElement===canvas)document.exitPointerLock?.();
 requestAnimationFrame(()=>{
  $("handover-title").focus({preventScroll:true});
  $("handover").scrollIntoView({block:"start",behavior:"instant"});
 });
}
function operate(where){
 if(menuOpen||!where||isClosed())return;
 if(dairyMode){dairy.open(where);return;}
 if(where==="panel"){
   if(closeRound(state)){say("Shift selesai. Laporan serah terima ada di bawah.");showHandover();state.log.push("Serah terima: "+state.service+" tindakan; outlet aktual di luar batas "+fmt(state.offSpec,0)+" detik simulasi.");}
   else {
    const reason=handoverBlock(state);
    say(({
     "holding":"Belum serah terima: aliran masih ke TK-03.",
     "reduced":"Belum serah terima: laju umpan masih rendah.",
     "no-transfer":"Belum serah terima: aliran berhenti. Cek tangki tujuan.",
     "test-mode":"Belum serah terima: setelan P-04 masih Uji.",
     "outlet-window":"Belum serah terima: outlet belum dalam batas selama 2 detik berturut-turut.",
     "no-product-hold":"Belum serah terima: perlu HOLD dari port produk.",
     "recheck":"Belum serah terima: ambil HOLD produk terbaru dan cocokkan dengan panel."
    })[reason]||"Belum serah terima.");
   }
 }else if(where==="feed"){conditionFeed(state);say("Pengondisi umpan disetel ke nominal. Pantau responsnya.");}
 else if(where==="divert"){toggleRoute(state);plantAudio.cue("valve");say("XV-07: aliran ke "+(state.route==="hold"?"TK-03 (tahan sementara).":"TK-02 (hasil)."));}
 else if(where==="rate"){toggleRate(state);plantAudio.cue("rate");say("FC-01: laju umpan "+fmt(state.rate,2)+" kg/s. Pantau suhu outlet.");}
 else if(where==="pump"){pump(state);plantAudio.cue("pump");say("Mode P-04 diubah. Aliran saat ini "+fmt(state.flow,2)+" kg/s.");}
 else if(where==="sensor"){swap(state);say("Modul referensi baru dipasang.");}
 else if(where==="product"){say("TK-02 sekarang "+fmt(state.productLevel,1)+"%.");}
 else {const m=probe(state,where);probeFrozen=null;
  say("Probe terpasang · "+(where==="outlet"?"produk":"balik pendingin")+". "+(desktop?"Tekan H untuk simpan bacaan.":"Ketuk HOLD untuk menyimpan."));
 }
 updateHud();
}
button.onclick=()=>operate(aimed());
function saveHold(){
 if(menuOpen||dairyMode||!state.scan||!accessible(state.scan.port))return;
 const v=hold(state);if(v){plantAudio.cue("hold");probeFrozen=v;state.log.push((v.port==="outlet"?"Produk":"Balik")+" HOLD "+fmt(v.actual)+" °C.");say("Bacaan HOLD disimpan.");updateHud();}
}
$("hold").onclick=saveHold;
const stick=$("stick");
function joystick(e){const b=stick.getBoundingClientRect(),dx=e.clientX-b.left-b.width/2,dy=e.clientY-b.top-b.height/2,len=Math.max(b.width*.35,Math.hypot(dx,dy));jx=dx/len;jz=dy/len;stick.firstElementChild.style.transform="translate("+Math.round(jx*26)+"px,"+Math.round(jz*26)+"px)";}
stick.addEventListener("pointerdown",e=>{if(joy!==null)return;joy=e.pointerId;stick.setPointerCapture(joy);joystick(e);});
stick.addEventListener("pointermove",e=>{if(e.pointerId===joy)joystick(e);});
for(const n of ["pointerup","pointercancel","lostpointercapture"])stick.addEventListener(n,e=>{if(e.pointerId===joy){joy=null;jx=0;jz=0;stick.firstElementChild.style.transform="";}});
const canvas=renderer.domElement;
function resetDairyPose(){
 const lab=dairyMode==='lab';
 loc.set(lab?.2:-4.05,1.55,floorZ+(lab?2.39:2.80));yaw=lab?2.91:.38;pitch=-.055;previous=0;
 $("goal-case").textContent=lab?"SHIFT 02":"SHIFT 01";
 document.querySelector(".help").textContent="WASD jalan · klik untuk bidik · E buka panel · Esc lepas mouse · P jeda";
 $("goal-title").textContent=lab?"Putuskan lot A21 dan A22 sebelum pengiriman":"Jaga ruang buffer dan putuskan nasib lot";
 $("goal-body").textContent=lab?"Truk OUT-07 siap muat. Dari mana izin lot datang, dan apa pengaruh pembagian dingin?":"Apa yang membuat tangki terus terisi? Pantau masuk dan keluar. Satu truk menunggu.";
 say(lab?"Lorong ini: lab, pendingin, gudang. Putar balik untuk pos kirim dan pengendali umpan.":"Jalan ke panel di lantai, bidik bidang hijau, tekan E. Escape melepas mouse.");
 window.scrollTo(0,0);
}
const dairy=makeDairyUI({
 onReset:resetDairyPose,
 beforePanel(){keyState.clear();if(document.pointerLockElement===canvas)document.exitPointerLock?.();},
 onPanelClose(){keyState.clear();if(!isClosed())canvas.focus({preventScroll:true});},
 onCommand(op){plantAudio.cue(({receive:"valve",feed:"rate",route:"valve",recover:"pump",record:"hold",ship:"hold"})[op]||"valve");}
});
function startDairy(mode){
 if(!dairyMode){
  dairyMode=mode;
  prepareDairyFloor();
  $("dash").hidden=true;$("dairy-dash").hidden=false;$("new").hidden=true;$("hold").hidden=true;$("handover").hidden=true;
  $('dairy-menu-copy').textContent=mode==='lab'?'Shift 02 · Bukti lab, gudang, dan alokasi pendingin.':'Shift 01 · Aliran bahan, keputusan lot, dan serah terima.';
  dairy.restart(mode);
 }
 audioGesture();setMenu(false);
}
if(desktop)document.addEventListener("mousemove",e=>{
 if(document.pointerLockElement!==canvas)return;
 yaw-=e.movementX*.0028;pitch=T.MathUtils.clamp(pitch-e.movementY*.0028,-.89,.74);
});
if(desktop)document.addEventListener("pointerlockchange",()=>{dragging=null;keyState.clear();});
canvas.addEventListener("pointerdown",e=>{if(menuOpen||dairy.panelOpen||e.button!==0)return;audioGesture();
 if(desktop){
  if(document.pointerLockElement===canvas)operate(aimed());
  else {const result=canvas.requestPointerLock?.();result?.catch?.(()=>{});}
  return;
 }
 if(dragging)return;dragging={id:e.pointerId, x:e.clientX,y:e.clientY,startX:e.clientX,startY:e.clientY,moved:false};canvas.setPointerCapture(e.pointerId);});
canvas.addEventListener("pointermove",e=>{
 if(!dragging||e.pointerId!==dragging.id)return;const d=dragging;
 const dist=Math.hypot(e.clientX-d.startX,e.clientY-d.startY);
 if(dist>8)d.moved=true;
 if(d.moved){yaw-=(e.clientX-d.x)*.0053;pitch=T.MathUtils.clamp(pitch-(e.clientY-d.y)*.0050,-.89,.74);}
 d.x=e.clientX;d.y=e.clientY;
});
canvas.addEventListener("pointerup",e=>{
 if(!dragging||e.pointerId!==dragging.id)return;
 const d=dragging;dragging=null;
 if(!d.moved){
  const r=canvas.getBoundingClientRect();
  const which=direct((e.clientX-r.left)/r.width*2-1,1-(e.clientY-r.top)/r.height*2);
  if(which)operate(which);
 }
});
for(const n of ["pointercancel","lostpointercapture"])canvas.addEventListener(n,e=>{if(dragging?.id===e.pointerId)dragging=null;});
addEventListener("keydown",e=>{
 if(e.target instanceof HTMLElement&&e.target.closest('input,textarea,select,[contenteditable=true]'))return;
 if(dairy.panelOpen)return;
 const k=e.key.toLowerCase();
 if(desktop&&(k==="p"||(k==="escape"&&menuOpen))&&!e.repeat){
  e.preventDefault();
  if(k==="escape"&&$("main-menu").dataset.page!=="home"){menuPage("home");return;}
  if(menuOpen){if(started)setMenu(false);}else setMenu(true);
  return;
 }
 if(menuOpen)return;
 if(k==="h"&&desktop&&!e.repeat){e.preventDefault();saveHold();return;}if(["w","a","s","d","arrowleft","arrowright","arrowup","arrowdown","q","r","e"].includes(k)){e.preventDefault();keyState.add(k);if(k==="e"&&!e.repeat)operate(aimed());}
});
addEventListener("keyup",e=>keyState.delete(e.key.toLowerCase()));
addEventListener("blur",()=>{keyState.clear();jx=jz=0;joy=null;dragging=null;stick.firstElementChild.style.transform="";});
const menu=$("main-menu"),menuScene=$("menu-scene");
const posterAt=new T.Vector3(4.25,2.63,4.5),posterLook=new T.Vector3(.62,1.06,-.66);
function fit(){
 const host=menuOpen?menuScene:mount,w=host.clientWidth,h=host.clientHeight;if(!w||!h)return;
 camera.aspect=w/h;
 camera.fov=menuOpen?Math.max(51,Math.min(76,59/camera.aspect)):Math.min(75,Math.max(61,T.MathUtils.radToDeg(2*Math.atan(Math.tan(T.MathUtils.degToRad(31))/camera.aspect))));
 camera.updateProjectionMatrix();renderer.setSize(w,h,false);menuDirty=true;
}
function menuPage(page,focus=true){
 menu.dataset.page=page;
 $("menu-home").hidden=page!=="home";
 $("menu-guide-panel").hidden=page!=="guide";
 $("menu-settings-panel").hidden=page!=="settings";
 if(focus)$(page==="home"?"menu-start":page==="guide"?"menu-guide-back":mount.dataset.graphics==="light"?"menu-light":"menu-normal").focus({preventScroll:true});
}
function setMenu(open){
 if(!desktop||open===menuOpen)return;
 menuOpen=open;syncAudio();previous=0;keyState.clear();jx=jz=0;joy=null;dragging=null;
 if(open){
  if(document.pointerLockElement===canvas)document.exitPointerLock?.();
  menu.hidden=false;document.body.classList.add("menu-open");canvas.setAttribute("aria-hidden","true");
  menuScene.append(canvas);
  $("menu-state").textContent=started?(isClosed()?"SHIFT SELESAI":"SHIFT DIJEDA"):"POS OPERATOR";
  $("menu-start").firstElementChild.textContent=started?(isClosed()?"Lihat hasil shift":"Lanjut shift"):"Mulai shift";
  $("menu-dairy").hidden=started;$("menu-dairy-lab").hidden=started;
  menuPage("home");$("root").inert=true;
 }else{
  $("root").inert=false;menu.hidden=true;document.body.classList.remove("menu-open");
  mount.prepend(canvas);canvas.removeAttribute("aria-hidden");started=true;
  canvas.focus({preventScroll:true});
 }
 fit();
}
if(desktop){
 const graphics=$("graphics");
 let lightGraphics=false;
 function setGraphics(light){
  lightGraphics=light;mount.dataset.graphics=light?"light":"normal";
  graphics.setAttribute("aria-pressed",String(light));
  $("menu-light").setAttribute("aria-pressed",String(light));
  $("menu-normal").setAttribute("aria-pressed",String(!light));
  graphics.textContent=light?"Grafis: Ringan":"Grafis: Standar";
  renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.5)*(light?.72:1));
  renderer.shadowMap.enabled=!light;renderer.shadowMap.needsUpdate=!light;fit();
  try {localStorage.setItem("plantdoctor-graphics",light?"light":"normal");} catch{}
 }
 let stored=false;try{stored=localStorage.getItem("plantdoctor-graphics")==="light";}catch{}
 graphics.hidden=false;$("open-menu").hidden=false;canvas.tabIndex=-1;
 setGraphics(stored);graphics.onclick=()=>setGraphics(!lightGraphics);
 $("open-menu").onclick=()=>setMenu(true);
 $("menu-start").onclick=()=>{audioGesture();setMenu(false);};
 $("menu-dairy").onclick=()=>startDairy("jam");
 $("menu-dairy-lab").onclick=()=>startDairy("lab");
 $("menu-audio").onclick=()=>{
  soundEnabled=!soundEnabled;plantAudio.setEnabled(soundEnabled);showAudioSetting();
  try{localStorage.setItem("plantdoctor-audio",soundEnabled?"on":"off");}catch{}
  if(soundEnabled)audioGesture();
 };
 showAudioSetting();
 $("menu-audio-test").onclick=async()=>{
  const note=$("menu-audio-result"),test=$("menu-audio-test");
  test.disabled=true;note.hidden=false;note.textContent="Menyiapkan dua nada…";
  const ok=await plantAudio.testTone();
  note.textContent=ok?"Dua nada dikirim. Tidak terdengar? Cek Volume Mixer dan perangkat keluaran Windows.":"Audio tidak bisa dimulai. Cek perangkat keluaran Windows.";
  setTimeout(()=>{test.disabled=false;},470);
 };
 $("menu-guide").onclick=()=>menuPage("guide");
 $("menu-settings").onclick=()=>menuPage("settings");
 $("menu-guide-back").onclick=()=>{menuPage("home",false);$("menu-guide").focus();};
 $("menu-settings-back").onclick=()=>{menuPage("home",false);$("menu-settings").focus();};
 $("menu-normal").onclick=()=>setGraphics(false);
 $("menu-light").onclick=()=>setGraphics(true);
}
let selectedTrend="temp",markerKey="";
for(const ch of document.querySelectorAll("[data-series]"))ch.onclick=()=>{
 selectedTrend=ch.dataset.series;
 for(const tab of document.querySelectorAll("[data-series]"))tab.setAttribute("aria-pressed",String(tab===ch));
 renderTrend();
};
function renderTrend(){
 const hist=state.history,win=windowFor(hist),prefs=channels[selectedTrend];
 const pt=(x,k)=>chartPoint(x.t,x[k],win,selectedTrend).map(n=>n.toFixed(1)).join(",");
 const line=k=>k&&hist.length>1?hist.map(x=>pt(x,k)).join(" "):"";
 $("trend").setAttribute("points",line(prefs.keys[0]));
 $("feedtrend").setAttribute("points",line(prefs.keys[1]));
 const ref=selectedTrend==="temp"?limit:selectedTrend==="flow"?2:null;
 $("limit").setAttribute("d",ref===null?"":"M35 "+chartPoint(0,ref,win,selectedTrend)[1]+"H424");
 ["hi","mid","lo"].forEach((x,i)=>$("axis-"+x).textContent=prefs.ticks[i]);
 $("t-left").textContent=fmt(win.start,0)+" s";$("t-right").textContent=fmt(win.end,0)+" s";
 $("trend-caption").textContent=prefs.caption;
 const marks=eventMarks(state.events,win),mKey=marks.map(m=>m.x.toFixed(1)+m.text).join("|");
 const group=$("event-marks");
 if(mKey!==markerKey){
  markerKey=mKey;const ns="http://www.w3.org/2000/svg";
  group.replaceChildren(...marks.map(m=>{
   const l=document.createElementNS(ns,"line");l.setAttribute("x1",m.x.toFixed(1));l.setAttribute("x2",m.x.toFixed(1));l.setAttribute("y1","7");l.setAttribute("y2","70");l.setAttribute("stroke","#f6dc8a");l.setAttribute("stroke-dasharray","2 3");
   const title=document.createElementNS(ns,"title");title.textContent=fmt(m.t,1)+" s · "+m.text;l.append(title);return l;
  }));
 }
 const event=state.events[state.events.length-1];
 $("latest-event").textContent=event?"Servis terakhir: "+fmt(event.t,1)+" s · "+event.text:"Garis kuning: waktu tindakan servis.";
}
function updateHud(){
 renderClip();
 const raw=indicated(state),ok=raw<=limit;
 syncAudio();updateAudio();
 renderTransmitter(raw,ok);renderLevels();renderRoute();
 panelLed.color.set(ok?"#9ab88d":"#e6a961");
 $("alarm").textContent=state.closed?"SHIFT SELESAI":ok?"OUTLET DALAM BATAS":"ALARM · SUHU PRODUK";
 $("alarm").classList.toggle("ok",ok);
 $("outlet-readout").dataset.alarm=String(!ok&&!state.closed);
 $("outlet-state").textContent=state.closed?"TERVERIFIKASI":ok?"DALAM BATAS":"DI ATAS BATAS";
 const caseId="KASUS "+String(round+1).padStart(2,"0");
 $("case").textContent=caseId;
 if($("goal-case").textContent!==caseId)$("goal-case").textContent=caseId;
 const goalTitle=state.closed?"Shift diserahkan":"Jaga mutu produk";
 if($("goal-title").textContent!==goalTitle){
  $("goal-title").textContent=goalTitle;
  $("goal-body").textContent=state.closed?"Cek hasil dan catatan tindakan di laporan bawah.":"Verifikasi suhu outlet sebelum serahkan shift. Batas produk: 61,5 °C.";
 }
 $("temp").textContent=fmt(raw)+" °C";$("feed").textContent=fmt(state.feed)+" °C";$("flow").textContent=fmt(state.flow,2)+" kg/s";$("feedLevel").textContent=fmt(state.feedLevel,1)+"%";$("productLevel").textContent=fmt(state.productLevel,1)+"%";$("service").textContent=state.service+" kali";$("mode").textContent=state.mode==="boost"?"Uji":"Nominal";
 $("held").textContent=state.held?(state.held.port==="outlet"?"PRODUK":"BALIK")+" · "+fmt(state.held.actual)+" °C · HOLD "+Math.floor(state.t-state.held.t)+" dtk":"PROBE · belum ada angka HOLD";
 renderTrend();
 const lk=state.log.join("|");if(lk!==heldLog){
  heldLog=lk;$("log").replaceChildren(...(state.log.length?state.log.slice(-7):["Belum ada tindakan."]).map(s=>{let li=document.createElement("li");li.textContent=s;return li;}));
 }
 meterCtx.fillStyle="#182e25";meterCtx.fillRect(0,0,512,256);
 meterCtx.textAlign="left";meterCtx.font="bold 26px monospace";meterCtx.fillStyle="#d6ecb4";meterCtx.fillText("OUTLET / TT-04",20,38);
 meterCtx.font="bold 87px monospace";meterCtx.fillStyle=ok?"#e2f0b0":"#ffc98e";meterCtx.fillText(fmt(raw)+"°C",18,135);
 meterCtx.fillStyle="#a4c4ac";meterCtx.font="bold 23px monospace";meterCtx.fillText("UMPAN "+fmt(state.feed)+" °C",20,188);meterCtx.fillText("PENDINGIN "+fmt(state.flow,2)+" kg/s",20,222);meterTex.needsUpdate=true;
}
$("new").onclick=()=>{round=(round+1)%faults.length;state=create(faults[round]);probeFrozen=null;$("handover").hidden=true;window.scrollTo(0,0);loc.set(desktop?-5.49:-5.0,1.55,desktop?3.81:2.05);yaw=desktop?-.66:0;pitch=-.035;heldLog=".";say("Panel TT-04 melaporkan outlet di atas batas. Cocokkan dengan bacaan di lapangan.");updateHud();};
$("new").disabled=false;$("game").hidden=false;$("startup").hidden=true;
fit();addEventListener("resize",fit);scene.updateMatrixWorld(true);updateHud();
if(desktop)setMenu(true);
const measureFrames=qa?[]:null,reticle=document.querySelector(".reticle");
let nextAim=0;
if(qa)Object.defineProperty(window,"plantQaMetrics",{value:()=>({frames:[...measureFrames],calls:renderer.info.render.calls,triangles:renderer.info.render.triangles})});
if(qa)Object.defineProperty(window,"plantQaAudio",{value:()=>plantAudio.status()});
if(qa)Object.defineProperty(window,"plantQaDairy",{value:()=>structuredClone(dairy.state)});
if(qa)Object.defineProperty(window,"plantQaShift",{value:()=>({elapsed:state.t,moved:state.moved,case:round,menuOpen})});
function frame(ms){
 if(menuOpen){
  const assetKey=document.documentElement.dataset.hxMesh+"|"+document.documentElement.dataset.fieldMesh;
  if(menuDirty||assetKey!==menuAssetKey){
   camera.position.copy(dairyMode?new T.Vector3(4.25,2.55,floorZ+4.25):posterAt);camera.lookAt(dairyMode?new T.Vector3(-.30,1.2,floorZ-.75):posterLook);camera.updateMatrixWorld();
   renderer.render(scene,camera);menuDirty=false;menuAssetKey=assetKey;
  }
  previous=0;requestAnimationFrame(frame);return;
 }
 if(measureFrames&&previous){measureFrames.push(ms-previous);if(measureFrames.length>100)measureFrames.shift();}

 const wallDt=previous?(ms-previous)/1000:0;
 const dt=Math.min(.05,wallDt);previous=ms;
 const sx=jx+(keyState.has("d")?1:0)-(keyState.has("a")?1:0);
 const sz=jz+(keyState.has("s")||keyState.has("arrowdown")?1:0)-(keyState.has("w")||keyState.has("arrowup")?1:0);
 if(keyState.has("arrowleft")||keyState.has("q"))yaw+=dt*1.12;
 if(keyState.has("arrowright")||keyState.has("r"))yaw-=dt*1.12;
 const n=Math.max(1,Math.hypot(sx,sz)),distance=dt*2.18/n,cos=Math.cos(yaw),sin=Math.sin(yaw);
 loc.x=T.MathUtils.clamp(loc.x+(sx*cos+sz*sin)*distance,-7.28,7.28);
 loc.z=T.MathUtils.clamp(loc.z+(-sx*sin+sz*cos)*distance,(dairyMode?floorZ:0)+.48,(dairyMode?floorZ+(dairyMode==="lab"?3.92:4.87):5.58));
 camera.position.copy(loc);camera.rotation.set(pitch,yaw,0,"YXZ");
 if(qaView){camera.position.copy(qaView.at);camera.lookAt(qaView.target);}
 camera.updateMatrixWorld();
 if(ms>=nextAim){
 nextAim=ms+48;aim=aimed();
 const label=isClosed()?"Shift selesai":desktop&&aim&&state.scan?.port===aim?"Ukur ulang · "+(aim==="outlet"?"produk":"balik"):aim?sites[aim].action:"Dekati dan arahkan ke alat";
 const target=$("target-tag");
 const tag=desktop&&!isClosed()&&aim?sites[aim].label:"";
 if(target.textContent!==tag)target.textContent=tag;
 target.hidden=!tag;
 if(button.textContent!==label)button.textContent=label;
 button.disabled=!aim||isClosed();
 $("hold").disabled=state.closed||!state.scan||!accessible(state.scan.port);
 reticle.classList.toggle("hot",!!aim);
 }
 if(dairyMode){
  if(!document.hidden)dairy.tick(Math.min(.25,wallDt));
  updateDairyFloor(dairy.state,document.hidden?0:dt);
 }else tick(state,dt);
 if(ms-dashboardTick>170){
  if(dairyMode){dairy.render();syncAudio();updateAudio();}
  else updateHud();
  dashboardTick=ms;
 }
 renderer.render(scene,camera);requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
