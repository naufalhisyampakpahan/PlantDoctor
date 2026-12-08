import * as T from 'three';
import {shopKit} from './dairy-look.mjs';
import {nextTruck} from './dairy-services.mjs';
export const serviceStations=[
 {key:'lab',x:-5.15,tag:'05 / LAB MUTU',label:'LM-21 · LAB MUTU'},
 {key:'cool',x:0,tag:'06 / PENDINGIN',label:'CH-21 · PENDINGIN BERSAMA'},
 {key:'cold',x:5.20,tag:'07 / GUDANG DINGIN',label:'GD-21 · GUDANG DINGIN'},
];
export function addServiceFloor({world,z,cube,physicalTag,housing,control,look}){
 const {make,steel,brushedDark:dark,polish}=look;
 const {box,rod,tube,part,finish}=shopKit(world);
 const black=make('#2c4549'),blue=make('#326a7c',.28,.46),green=make('#137d77');
 const white=make('#d9dfd5'),sand=make('#b09a7a'),floor=make('#4e676d');
 const led=new T.MeshBasicMaterial({color:'#dbfaff',toneMapped:false});
 const marker=new T.MeshBasicMaterial({color:'#73dbc1',toneMapped:false});
 const plate=(txt,x,y,zz,w,theme=null,h=w*.16)=>{
  const p=physicalTag(txt,x,y,zz,w,theme??{bg:'#203a42',line:'#6da9a2',ink:'#e3f7ef'},h);
  p.rotation.y=Math.PI;return p;
 };
 // Opposite bank from the inherited equipment. Safety aisle remains clear between rows.
 box(0,.007,z+3.74,14.8,.011,.065,blue);
 for(const x of [-7.2,-2.75,2.7,7.2])box(x,.022,z+4.47,.045,.021,1.43,blue);
 box(0,3.43,z+5.16,14.97,.07,.13,dark);
 for(const x of [-5.16,0,5.2]){
  box(x,3.13,z+4.86,3.42,.070,.89,black,.008);
  box(x,3.086,z+4.75,3.07,.019,.10,led,.005);
 }
 // LM-21: instrument bench, two specimen racks, compact enclosed instrument and a display.
 box(-5.05,.982,z+4.87,3.39,.137,.81,polish,.020);
 box(-5.98,.515,z+4.92,1.12,.81,.55,white,.035);
 box(-5.98,.52,z+4.63,.99,.69,.027,blue,.024);
 for(const y of [.32,.55,.77])box(-5.98,y,z+4.604,.41,.030,.047,dark,.010);
 for(const x of [-5.07,-3.52])box(x,.52,z+4.93,.080,.88,.089,dark,.01);
 box(-5.10,1.26,z+4.93,.87,.44,.63,white,.053);
 box(-5.10,1.255,z+4.607,.722,.342,.03,blue,.023);
 box(-5.13,1.294,z+4.577,.435,.156,.016,black,.019);
 box(-5.13,1.294,z+4.567,.360,.096,.012,marker,.016);
 box(-5.101,1.16,z+4.567,.611,.055,.076,dark,.010);
 box(-3.83,1.108,z+4.77,.62,.134,.315,dark,.015);
 for(let i=0;i<6;i++){
  const x=-4.078+i*.095;
  rod([x,1.178,z+4.70],[x,1.359,z+4.70],.024,white,.024,12);
  rod([x,1.356,z+4.70],[x,1.397,z+4.70],.028,green,.028,12);
  rod([x,1.178,z+4.824],[x,1.320,z+4.824],.024,white,.024,12);
  rod([x,1.319,z+4.824],[x,1.36,z+4.824],.028,blue,.028,12);
 }
 plate('LM-21  ·  ANALISIS BUKTI LOT',-5.02,2.16,z+5.189,2.15);
 // CH-21: chiller skid, guards, twin fan grilles, blue/gold branch pipes.
 box(0,.16,z+4.94,3.73,.19,.716,dark,.018);
 box(-.44,.86,z+4.946,2.52,1.23,.67,blue,.045);
 box(-.44,.878,z+4.594,2.37,1.080,.022,dark,.018);
 for(const x of [-1.025,.12]){
  rod([x,.91,z+4.584],[x,.91,z+4.56],.423,steel,.414,48);
  rod([x,.91,z+4.555],[x,.91,z+4.53],.380,black,.380,48);
  rod([x,.91,z+4.527],[x,.91,z+4.500],.074,polish,.074,24);
  for(let j=0;j<7;j++){
   const a=j*Math.PI*2/7,X=x+Math.cos(a)*.198,Y=.91+Math.sin(a)*.198;
   const q=new T.Quaternion().setFromAxisAngle(new T.Vector3(0,0,1),a+.35);
   box(X,Y,z+4.512,.24,.062,.014,dark,.008,{q});
  }
  for(const [dx,dy] of [[-.265,.265],[.265,.265],[-.265,-.265],[.265,-.265]]){
   rod([x+dx,.91+dy,z+4.534],[x+dx,.91+dy,z+4.492],.025,polish,.025,6);}
 }
 const warm=make('#c39659',.51,.34);
 rod([1.06,.47,z+4.87],[1.06,1.25,z+4.87],.162,steel,.162,32);
 tube([[1.06,1.25,z+4.87],[1.06,2.42,z+4.87],[-1.22,2.42,z+4.87],[-1.22,3.38,z+4.87]],blue,.057,.15);
 tube([[1.06,.47,z+4.87],[1.52,.47,z+4.87],[1.52,2.70,z+4.87],[3.15,2.70,z+4.87],[3.15,3.38,z+4.87]],warm,.059,.15);
 for(const [x,y] of [[1.06,1.7],[1.06,2.19],[1.52,1.42],[1.52,2.33]])rod([x,y-.025,z+4.87],[x,y+.025,z+4.87],.082,polish,.082,22);
 plate('PROSES',-.55,2.42,z+4.797,.89);
 plate('GUDANG',2.35,2.70,z+4.792,.90);
 // GD-21: insulated door with gasket and viewing light; two load shelves and an amber door lamp.
 const dx=5.20;
 box(dx,1.39,z+5.124,3.85,2.77,.14,dark,.031);
 box(dx,1.39,z+5.029,3.58,2.57,.084,white,.026);
 box(dx,1.38,z+4.972,3.21,2.36,.059,blue,.037);
 box(dx,1.38,z+4.934,2.95,2.14,.018,black,.022);
 const leaf=box(dx,1.38,z+4.901,2.84,2.06,.065,blue,.035,{dynamic:true});
 const handle=box(dx-.86,1.29,z+4.855,.058,.34,.079,polish,.018,{dynamic:true});
 const window=box(dx+.14,1.74,z+4.855,.71,.43,.04,black,.052,{dynamic:true});
 box(dx,2.48,z+4.87,2.88,.079,.119,steel,.018);
 const light=new T.MeshBasicMaterial({color:'#89d9c4',toneMapped:false});
 box(dx+1.47,2.55,z+4.85,.14,.13,.13,light,.018,{dynamic:true});
 for(const x of [3.44,6.92]){
  box(x,.43,z+4.87,.108,.82,.108,blue,.012);
  box(x,.69,z+4.817,.10,.074,.016,warm);
 }
 const pallet=[];
 for(const u of [-.23,0,.23])box(dx,.242,z+4.90+u,1.53,.061,.16,sand,.008);
 for(const [x,y] of [[-.33,.47],[.18,.47],[-.075,.825]]){
  pallet.push(box(dx+x,y,z+4.882,.46,.33,.32,sand,.027,{dynamic:true}));
  pallet.push(box(dx+x,y+.16,z+4.882,.034,.016,.302,white,.002,{dynamic:true}));
 }
 plate('RAK / AREA MUAT GD-21',dx,2.27,z+4.833,1.55);
 const displays=[];
 for(const {key,x,tag} of serviceStations){
  const pz=z+4.50;
  plate(tag,x,2.91,z+4.814,2.51);
  box(x,.58,pz,.137,.98,.141,dark,.017);
  box(x,.064,pz,.525,.103,.409,steel,.019);
  housing(x,1.18,pz,.777,.411,.358,steel,.039);
  control(x,1.083,pz-.207,green,key,.474,.103);
  const cv=document.createElement('canvas');cv.width=512;cv.height=125;
  const ctx=cv.getContext('2d'),map=new T.CanvasTexture(cv);map.colorSpace=T.SRGBColorSpace;
  cube(x,1.249,pz-.198,.648,.150,.017,new T.MeshBasicMaterial({map,toneMapped:false}),key);
  displays.push({key,ctx,map,last:''});
 }
 finish();
 return (s,dt)=>{
  if(!s.services)return;
  const d=s.services, door=s.t<d.doorUntil;
  const shift=door?1.06:0,n=Math.min(1,dt*10);
  for(const [o,x] of [[leaf,dx],[handle,dx-.86],[window,dx+.14]])o.position.x+=(x+shift-o.position.x)*n;
  light.color.set(door?'#ffb669':d.stress>28?'#faca83':'#a7e7ca');
  for(const b of pallet)b.visible=!!d.staged;
  const truck=nextTruck(s);
  for(const o of displays){
   const pair={
    lab:['LM-21 / LAB MUTU',d.instrument?'UJI '+d.instrument.id+' · '+(d.instrument.ready-s.t)+' dtk':d.sample?'SAMPEL '+d.sample.id:'SIAP'],
    cold:['GD-21 / GUDANG',door?'PINTU TERBUKA':truck.wait?'TRUK JEDA · '+truck.wait+' dtk':truck.id+' · SIAP MUAT'],
    cool:['CH-21 / KAPASITAS',d.last.process+' PROSES / '+d.last.cold+' DINGIN'],
   }[o.key];
   if(o.last===pair[1])continue;o.last=pair[1];
   const {ctx:c,map}=o;c.fillStyle='#142c30';c.fillRect(0,0,512,125);
   c.font='bold 24px monospace';c.fillStyle='#a8c7c5';c.fillText(pair[0],13,34,483);
   c.font='bold 43px monospace';c.fillStyle='#e8fbe5';c.fillText(pair[1],13,94,480);map.needsUpdate=true;
  }
 };
}
