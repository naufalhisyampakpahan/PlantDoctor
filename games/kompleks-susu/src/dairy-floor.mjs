import * as T from 'three';
import {addServiceFloor} from './dairy-service-floor.mjs';
import {dairyLook,shopKit} from './dairy-look.mjs';
export const floorZ=26;
export const dairyStations=[
 {key:'dock',x:-5.6,tag:'01 / PENERIMAAN',label:'TR-18 · PENERIMAAN'},
 {key:'line',x:-1.9,tag:'02 / PROSES',label:'TK-12 · BUFFER DAN UMPAN'},
 {key:'pack',x:1.9,tag:'03 / PENGEMASAN',label:'PK-01 · PANEL LOKAL'},
 {key:'release',x:5.6,tag:'04 / POS KIRIM',label:'QA-01 · BUKTI DAN LOT'},
];
const sum=a=>a.reduce((n,b)=>n+b.u,0)/24;
export function dairyFloor({cube,physicalTag,housing,control,scene,world,renderer,services=false}){
 const z=floorZ,look=dairyLook(renderer),{make,steel,polish,brushedDark:dark}=look;
 const {box,rod,tank,tube,part,finish}=shopKit(world);
 const black=make('#2a3b40'),rubber=make('#253137'),oilBlue=make('#375a64',.29,.44);
 const white=make('#c9d2cd'),teal=make('#17776e',.16,.42),cream=make('#dcc5a1');
 const gold=make('#ddac54',.12,.55),paper=make('#bda282'),wall=make('#9ba7a4');
 const ceiling=make('#47565d'),tread=make('#515c61',.045,.69),pipeBrass=make('#bf8752',.63,.29);
 const ferrule=(x,y,zz,axis='x',r=.071)=>{
  const k={x:0,y:1,z:2}[axis],a=[x,y,zz],b=[x,y,zz];a[k]-=.021;b[k]+=.021;rod(a,b,r,polish,r,24);
 };
 const bolt=(x,y,zz)=>rod([x,y,zz],[x,y+.027,zz],.014,polish,.014,6);
 const foot=(x,y,zz)=>{
  rod([x,.03,zz],[x,.075,zz],.079,steel);
  rod([x,.075,zz],[x,y,zz],.029,polish);
  bolt(x+.045,.066,zz);
 };
 const cv=document.createElement('canvas');cv.width=cv.height=128;const shadowCtx=cv.getContext('2d');
 const fade=shadowCtx.createRadialGradient(64,64,5,64,64,62);
 fade.addColorStop(0,'rgba(10,24,28,.55)');fade.addColorStop(.55,'rgba(10,24,28,.31)');fade.addColorStop(1,'rgba(10,24,28,0)');
 shadowCtx.fillStyle=fade;shadowCtx.fillRect(0,0,128,128);
 const shadow=new T.MeshBasicMaterial({map:new T.CanvasTexture(cv),transparent:true,depthWrite:false});
 const contacts=[[-5.67,z-1.50,2.96,1.40],[-3.16,z-1.68,1.53,1.54],[-1.93,z-1.63,1.86,1.67],[-.58,z-1.67,1.17,1.31],[1.82,z-1.61,4.0,1.62],[5.37,z-1.40,2.91,1.31],[6.81,z-1.84,1.24,1.19],[-5.6,z-.28,.95,.67],[-1.9,z-.28,.95,.67],[1.9,z-.28,.95,.67],[5.6,z-.28,.95,.67]];
 for(const [x,zz,w,d] of contacts){
  const g=new T.PlaneGeometry(w,d);g.rotateX(-Math.PI/2);
  part(g,x,.010,zz,shadow,{shadow:false});
 }
 const bulb=new T.MeshBasicMaterial({color:'#f2ffff',toneMapped:false});
 const icon={
  cool:{bg:'#182d32',line:'#55777b',ink:'#e4f2e9'},
  gold:{bg:'#372e21',line:'#9d7947',ink:'#fff0cc'},
  light:{bg:'#d4ded8',line:'#82998e',ink:'#273f43'},
 };
 function plate(txt,x,y,zz,w=1,style=icon.cool,h=w*.17){return physicalTag(txt,x,y,zz,w,style,h);}
 // Epoxy, expansion joints, wall reveals, articulated service raceway, washable kick plate.
 box(0,-.13,z+1.15,15.42,.25,8.1,tread,0,{shadow:false});
 box(0,2.12,z-2.95,15.4,4.25,.15,wall,0,{shadow:false});
 for(const x of [-7.7,7.7])box(x,2.12,z+1.15,.16,4.24,8.23,wall,0,{shadow:false});
 box(0,2.09,z+5.31,15.41,4.20,.12,wall,0,{shadow:false});
 box(0,3.99,z+1.16,15.42,.15,8.18,ceiling,0,{shadow:false});
 box(0,.22,z-2.82,15.1,.34,.064,dark,0,{shadow:false});
 for(const x of [-7.28,-3.80,.0,3.75,7.28]){
  box(x,2.04,z-2.79,.12,4.08,.23,ceiling,0,{shadow:false});
  box(x,3.83,z+1.12,.22,.19,8.12,ceiling,0,{shadow:false});
 }
 for(let x=-7.2;x<=7.4;x+=2.4)box(x,.002,z+1.15,.012,.004,8,tread);
 for(const zz of [-.50,1.42,3.39])box(0,.002,z+zz,15.33,.004,.010,black);
 box(0,.005,z+.37,15.06,.005,.055,gold);
 for(let x=-7.1;x<7.2;x+=.61)box(x,.006,z+3.86,.39,.006,.045,gold);
 box(0,3.38,z-2.68,14.96,.09,.16,black);
 for(const [x,top] of [[-6.9,2.61],[-4.6,2.05],[.29,2.22],[3.46,2.34],[6.57,1.79]]){
  rod([x,3.36,z-2.68],[x,top,z-2.68],.018,dark);
  box(x,top,z-2.66,.191,.223,.092,oilBlue,.014);
  for(const dx of [-.064,.064])box(x+dx,top+.086,z-2.609,.015,.015,.008,polish);
 }
 for(const x of [-7.49,7.49])for(const zz of [-1.78,1.04,3.81]){
  box(x,1.19,z+zz,.104,2.37,.103,ceiling,.012);
  box(x,1.04,z+zz,.121,.075,.128,steel,.008);
 }
 for(let x=-6.9;x<7.3;x+=.42)box(x,3.38,z-2.68,.028,.10,.18,dark);
 for(const x of [-5.6,-1.9,1.9,5.6]){
  box(x,3.73,z+.98,.26,.10,3.50,black,.02);
  for(const u of [-.058,.058])box(x+u,3.672,z+.98,.076,.014,3.38,bulb,.004);
  const area=new T.PointLight(0xe0fffa,18,6.7,2);
  area.position.set(x,3.30,z+1.0);scene.add(area);
 }
 const key=new T.DirectionalLight(0xfff0d7,1.75);key.position.set(-5.6,6.9,z+4.4);key.target.position.set(.1,.8,z-1.5);
 key.castShadow=true;key.shadow.mapSize.set(1024,1024);key.shadow.camera.left=-9;key.shadow.camera.right=9;
 key.shadow.camera.top=5.1;key.shadow.camera.bottom=-5.1;key.shadow.camera.far=18;
 key.shadow.normalBias=.022;key.shadow.bias=-.0001;scene.add(key,key.target);
 // DOK: shutter, rack-mounted receiving pump, strainer with bolted cap, visible suction hose.
 box(-5.59,1.46,z-2.72,3.26,2.92,.13,black,.013);
 box(-5.59,1.44,z-2.63,2.91,2.61,.045,oilBlue);
 for(let i=0;i<19;i++)box(-5.59,.19+i*.137,z-2.604,2.89,.023,.021,dark);
 for(const x of [-7.11,-4.08]){box(x,1.41,z-2.54,.133,2.81,.18,dark,.009);box(x,.46,z-2.42,.144,.86,.054,gold);}
 plate('DOK 1  /  TR-18',-5.62,2.49,z-2.56,1.12);
 const dz=z-1.53;
 for(const x of [-6.80,-4.55])for(const u of [-.34,.34])foot(x,.21,dz+u);
 for(const u of [-.36,.36])box(-5.67,.27,dz+u,2.47,.145,.105,dark,.014);
 for(const x of [-6.76,-4.61])box(x,.27,dz,.10,.144,.85,dark,.012);
 box(-5.68,.37,dz,2.39,.06,.83,steel,.011);
 box(-5.92,.46,dz,.78,.14,.37,black,.023);
 rod([-6.35,.67,dz],[-5.69,.67,dz],.18,oilBlue,.18,36);
 rod([-6.44,.67,dz],[-6.33,.67,dz],.16,dark,.174,32);
 for(let i=0;i<9;i++)rod([-6.33+i*.059,.67,dz],[-6.304+i*.059,.67,dz],.195,oilBlue,.195,24);
 box(-6.09,.865,dz,.28,.13,.23,black,.033);
 rod([-5.78,.67,dz],[-5.53,.67,dz],.105,dark);
 rod([-5.51,.67,dz-.125],[-5.51,.67,dz+.125],.162,polish,.173,32);
 rod([-5.51,.67,dz+.122],[-5.51,.67,dz+.223],.072,polish);
 tube([[-5.51,.67,dz+.223],[-5.51,.67,dz+.43],[-5.17,.67,dz+.43],[-4.76,.67,dz+.43]],polish,.052);
 tube([[-4.76,.67,dz+.43],[-4.50,.64,dz+.43],[-4.38,.29,dz+.40],[-4.68,.17,dz+.24],[-5.17,.17,dz+.10],[-5.60,.18,dz-.10],[-6.79,.40,dz-.51]],rubber,.058,.24);
 ferrule(-4.76,.67,dz+.43,'x',.079);ferrule(-5.51,.67,dz+.212,'z',.086);
 tube([[-5.51,.82,dz],[-5.51,1.48,dz],[-5.51,2.62,dz],[-5.51,2.62,z-2.33],[-3.16,2.62,z-2.33]],polish,.048,.15);
 rod([-5.51,.98,dz],[-5.51,1.28,dz],.082,steel,.082,28);
 ferrule(-5.51,1.0,dz,'y',.102);ferrule(-5.51,1.27,dz,'y',.10);
 plate('P-11  ·  MANIFOLD MASUK',-5.67,.503,dz+.428,1.29);
 // Three vessels, distinct capacities and profiles. Lower outlets and top fittings are connected.
 const vessels=[
  {x:-3.16,r:.48,b:.46,top:2.22,id:'TK-11',name:'SILO UMPAN',max:750,k:'raw',zz:z-1.68},
  {x:-1.93,r:.60,b:.43,top:2.43,id:'TK-12',name:'BUFFER PRODUK',max:1000,k:'buffer',zz:z-1.63},
  {x:-.58,r:.36,b:.40,top:1.74,id:'TK-13',name:'TAHAN',max:200,k:'hold',zz:z-1.67},
 ];
 const levels=[];
 for(const {x,r,b,top,id,name,max,k,zz} of vessels){
  const shoulder=top-.19,outer=r*(k==='buffer'?1:.97);
  tank(x,0,zz,[[0,b],[r*.19,b],[r*.48,b+.028],[r*.80,b+.104],[r*.95,b+.18],[outer,b+.235],
   [outer,shoulder],[outer*.979,shoulder+.075],[outer*.91,shoulder+.119],[outer*.73,top-.029],[outer*.44,top-.003],[0,top]],steel);
  for(const d of [b+.27,shoulder-.037]){
   rod([x,d-.011,zz],[x,d+.011,zz],outer+.008,polish,outer+.008,48);
  }
  for(const j of [Math.PI/4,3*Math.PI/4,5*Math.PI/4,7*Math.PI/4]){
   const a=x+r*.72*Math.cos(j),c=zz+r*.72*Math.sin(j);
   rod([a,.09,c],[a,b+.16,c],.067,dark,.079,20);foot(a,.12,c);
  }
  const front=zz+outer;
  rod([x,top-.001,zz],[x,top+.084,zz],r*.188,polish,r*.188,24);
  ferrule(x,top+.077,zz,'y',r*.212);
  const hx=x-r*.34,hz=zz+.10;
  rod([hx,top-.047,hz],[hx,top+.014,hz],r*.25,polish,r*.25,28);
  for(let i=0;i<6;i++){
   const a=i/6*Math.PI*2;bolt(hx+Math.cos(a)*r*.21,top+.012,hz+Math.sin(a)*r*.21);}
  plate(id,x,1.49,front+.007,r*1.09,icon.light,r*.235);
  plate(name,x,1.34,front+.013,r*1.12,icon.cool,r*.166);
  const gx=x+outer*.53,gz=zz+outer*.855,y=b+.33,h=Math.max(.39,top-y-.31);
  box(gx,y+h/2,gz,.087,h+.096,.061,black,.014);
  box(gx,y+h/2,gz+.035,.040,h,.014,dark);
  const marker=box(gx,y,gz+.048,.046,.029,.018,k==='hold'?gold:teal,.007,{dynamic:true});
  for(let i=0;i<6;i++)box(gx+.035,y+i*h/5,gz+.036,.018,.006,.012,white);
  for(const end of [y,y+h])rod([gx,end,gz-.106],[gx,end,gz+.038],.016,polish);
  levels.push({k,y,h,max,marker});
 }
 // Separated intake, process-to-filler, and diversion. No route starts in empty space.
 tube([[-3.16,2.62,z-2.33],[-3.16,2.62,z-1.68],[-3.16,2.304,z-1.68]],polish,.048,.11);
 tube([[-3.16,.46,z-1.68],[-3.16,.27,z-1.68],[-3.16,.27,z-2.39],[-1.93,.27,z-2.39],[-1.93,2.79,z-2.39],[-1.93,2.79,z-1.63],[-1.93,2.514,z-1.63]],polish,.046,.12);
 tube([[-1.93,.43,z-1.63],[-1.93,.26,z-1.63],[-1.93,.26,z-2.14],[-.18,.26,z-2.14],[-.18,2.64,z-2.14],[.93,2.64,z-2.14],[.93,2.13,z-2.14]],polish,.052,.145);
 tube([[-.18,1.98,z-2.14],[-.58,1.98,z-2.14],[-.58,1.98,z-1.67],[-.58,1.824,z-1.67]],pipeBrass,.041,.09);
 for(const [x,y,zz,a,m] of [[-5.22,2.62,-2.33,'x','in'],[-3.58,2.62,-2.33,'x','in'],[-1.93,2.12,-2.39,'y','feed'],[-.18,1.53,-2.14,'y','feed'],[-.18,2.36,-2.14,'y','feed'],[.46,2.64,-2.14,'x','prod']])ferrule(x,y,z+zz,a,m==='prod'?.079:.069);
 rod([-.18,1.98,z-2.14],[-.18,1.98,z-1.99],.101,steel,.088,24);
 rod([-.18,1.98,z-1.99],[-.18,1.98,z-1.855],.085,oilBlue,.085,24);
 plate('XV-13',-.18,1.985,z-1.765,.22,icon.gold);
 // PK-01: stainless enclosed filler, inspection panels, exit conveyor and all its separate rollers.
 const cz=z-1.58, conveyorY=.91,gz=cz+.51;
 for(const x of [.29,1.58,2.18,3.38])for(const d of [-.36,.36]){foot(x,.18,cz+d);box(x,.45,cz+d,.085,.57,.085,dark,.008);}
 for(const d of [-.44,.44]){
  box(1.84,.79,cz+d,3.47,.155,.056,steel,.013);
  box(1.84,1.024,cz+d,3.47,.069,.048,teal,.007);
 }
 for(let x=.16;x<3.58;x+=.095)rod([x,.90,cz-.399],[x,.90,cz+.399],.034,polish,.034,16);
 for(const x of [.22,.83,1.41,2.06,2.71,3.43]){
  box(x,.974,cz+.43,.070,.10,.050,dark,.009);bolt(x,.999,cz+.466);
 }
 const bodyX=1.35;
 box(bodyX,1.994,cz,2.18,.279,1.34,steel,.042);
 box(bodyX,1.725,cz-.53,1.96,.56,.23,oilBlue,.025);
 box(bodyX,.47,cz-.52,2.02,.67,.29,white,.035);
 box(bodyX,.48,cz-.35,1.62,.55,.021,dark,.02);
 for(const x of [.35,1.28,2.38])for(const d of [-.61,.57])box(x,1.25,cz+d,.077,1.26,.083,dark,.01);
 for(const f of [-.59,.57]){box(bodyX,1.115,cz+f,2.08,.065,.080,steel,.007);box(bodyX,1.783,cz+f,2.08,.062,.080,steel,.007);}
 // Subtle smoked inspection panels and guillotined edges. Cartons remain clearly visible.
 const glazing=new T.MeshPhysicalMaterial({color:'#87bfc1',transparent:true,opacity:.16,roughness:.24,metalness:.06,envMap:steel.envMap,depthWrite:false});
 for(const x of [.81,1.83]){
  const window=box(x,1.448,gz+.046,.88,.58,.010,glazing,.007,{dynamic:true});window.renderOrder=3;
  box(x+.297,1.457,gz+.078,.027,.244,.061,black,.010);
  for(const y of [1.23,1.65])box(x-.401,y,gz+.054,.049,.07,.032,dark,.008);
 }
 for(const x of [.78,1.18,1.58,1.98]){
  rod([x,1.49,cz-.05],[x,1.66,cz-.05],.043,steel,.046,18);
  rod([x,1.384,cz-.05],[x,1.49,cz-.05],.020,polish,.020,18);
 }
 box(1.36,1.972,cz+.679,2.03,.147,.025,oilBlue,.013);
 plate('PK-01  /  PENGISI LINIER',1.36,1.973,cz+.694,1.63,icon.cool,.116);
 for(const x of [.83,1.76])box(x,1.776,cz+.625,.47,.034,.046,bulb,.008);
 const lamp=new T.MeshBasicMaterial({color:'#ffb158',toneMapped:false});
 rod([2.20,2.135,cz+.32],[2.20,2.34,cz+.32],.025,steel);
 rod([2.20,2.34,cz+.32],[2.20,2.518,cz+.32],.052,lamp,.052,20,{shadow:false});
 for(const y of [2.341,2.397,2.456,2.516])rod([2.20,y,cz+.32],[2.20,y+.012,cz+.32],.055,black,.055,20);
 box(3.26,.66,cz-.42,.32,.27,.34,oilBlue,.042);
 rod([3.26,.67,cz-.83],[3.26,.67,cz-.53],.12,oilBlue);
 for(let i=0;i<6;i++)rod([3.26,.67,cz-.808+i*.039],[3.26,.67,cz-.79+i*.039],.137,dark,.137,16);
 box(3.23,1.24,cz+.43,.125,.22,.11,steel,.011);
 box(3.23,1.241,cz+.49,.083,.12,.019,teal,.008);
 const cartonTex=(()=>{const cv=document.createElement('canvas');cv.width=128;cv.height=128;const c=cv.getContext('2d');c.fillStyle='#e7e4d6';c.fillRect(0,0,128,128);c.fillStyle='#126b62';c.fillRect(0,73,128,55);c.fillStyle='#103b36';c.font='bold 22px sans-serif';c.fillText('SUSU',14,45);c.font='11px monospace';c.fillText('PLANTDOCTOR',14,62);c.fillStyle='#f5ece2';c.fillText('LOT • 01',14,94);const t=new T.CanvasTexture(cv);t.colorSpace=T.SRGBColorSpace;return t;})();
 const cartonMat=make('#ffffff');cartonMat.map=cartonTex;
 const cartons=[0,1,2,3,4,5].map(i=>{
  const boxMesh=box(.23+i*.53,1.047,cz+.12,.118,.222,.114,cartonMat,.006,{dynamic:true});
  const topMesh=box(.23+i*.53,1.167,cz+.12,.107,.022,.108,white,.005,{dynamic:true});
  return {boxMesh,topMesh};
 });
 // QA: paired inspection table, scales and stacks of labelled corrugate on a pallet.
 for(const x of [4.55,6.18])for(const zz of [z-1.75,z-1.06]){foot(x,.15,zz);box(x,.49,zz,.070,.70,.070,dark,.01);}
 box(5.37,.888,z-1.39,2.13,.12,.94,steel,.022);
 box(5.37,.286,z-1.40,1.82,.062,.67,dark,.008);
 box(4.80,.982,z-1.33,.52,.09,.35,dark,.027);
 box(4.79,1.044,z-1.38,.45,.040,.26,polish,.019);
 box(5.10,1.174,z-1.61,.18,.28,.12,black,.017);
 plate('QA-01  ·  VERIFIKASI LOT',5.38,.879,z-.914,1.54);
 const px=6.83,pz=z-1.82;
 for(const u of [-.29,0,.29])box(px,.105,pz+u,.91,.10,.135,paper,.007);
 for(const u of [-.318,-.159,0,.159,.318])box(px+u,.183,pz,.133,.062,.84,paper,.006);
 for(const [dx,y,dw] of [[-.17,.32,.31],[.17,.32,.31],[-.17,.542,.31],[.17,.542,.31]]){
  box(px+dx,y,pz,dw,.22,.40,paper,.012);
  box(px+dx,y+.111,pz,.027,.006,.394,cream);
  plate('LOT / 01',px+dx,y,pz+.202,.158,icon.light,.050);
 }
 plate('HANYA LOT DENGAN IZIN',6.30,1.56,z-2.77,1.68,icon.gold);
 const displays=[];
 for(const [i,{x,key,tag}] of dairyStations.entries()){
  plate(tag,x,3.07,z-2.683,2.62,icon.cool,.287);
  const accent=i===2?oilBlue:dark;
  // Shared interaction position, but mounted controls get different backing at each station.
  box(x,.067,z-.28,i===2?.66:.53,.099,.46,steel,.02);
  if(i===0||i===3){for(const dx of [-.115,.115])box(x+dx,.61,z-.329,.073,.98,.073,accent,.009);}
  else{box(x,.56,z-.316,.144,.99,.18,accent,.018);box(x,.64,z-.273,.019,.48,.009,polish);}
  housing(x,1.18,z-.282,.77,.376,.34,steel,.038);
  box(x,1.188,z-.105,.693,.310,.028,black,.024);
  control(x,1.085,z-.085,teal,key,.49,.126);
  for(const dx of [-.304,.304])box(x+dx,1.090,z-.069,.026,.026,.031,i===2?gold:cream,.006);
  const screen=document.createElement('canvas');screen.width=512;screen.height=124;
  const ctx=screen.getContext('2d'),map=new T.CanvasTexture(screen);map.colorSpace=T.SRGBColorSpace;
  cube(x,1.245,z-.076,.614,.138,.015,new T.MeshBasicMaterial({map,toneMapped:false}),key);
  displays.push({ctx,map,last:'',i,key,title:['TR-18 / PENERIMAAN','TK-12 / BUFFER','PK-01 / PENGEMAS','QA-01 / PENGIRIMAN'][i]});
 }
 finish();
 const serviceFloor=services?addServiceFloor({world,z,cube,physicalTag,housing,control,look}):null;
 let phase=0;
 return function update(s,dt){
  serviceFloor?.(s,dt);
  if(!s.jam&&!s.closed)phase=(phase+dt*.58)%3.30;
  for(const [i,{boxMesh,topMesh}] of cartons.entries())boxMesh.position.x=topMesh.position.x=.235+(i*.545+phase)%3.30;
  lamp.color.set(s.jam?'#ff9744':'#81dfb7');
  for(const {k,y,h,max,marker} of levels)marker.position.y=y+h*Math.min(1,sum(s[k])/max);
  const values=[s.received?'DITERIMA':'1 TRUK ANTRE',Math.round(sum(s.buffer))+' / 1000 kg',s.jam?'BERHENTI':'JALAN',Math.round(sum(s.sent))+' kg TERKIRIM'];
  for(const d of displays){
   const label=values[d.i];if(d.last===label)continue;d.last=label;
   const {ctx:c,map}=d;c.fillStyle='#132b2b';c.fillRect(0,0,512,124);
   c.fillStyle='#78b1a8';c.fillRect(0,0,512,5);
   c.font='bold 24px monospace';c.fillStyle='#acc7c4';c.fillText(d.title,14,35,480);
   c.font='bold 49px monospace';c.fillStyle=d.i===2&&s.jam?'#ffd294':'#e8ffeb';c.fillText(label,14,95,439);
   c.fillStyle='#b2e0cc';c.fillRect(465,60,23,23);map.needsUpdate=true;
  }
 };
}
