import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

// Authored light rig reflected by steel. No downloaded HDRI or runtime network calls.
export function dairyLook(renderer){
 const w=256,h=128,data=new Uint16Array(w*h*4);
 const soft=(x,w)=>Math.exp(-Math.pow(x/w,4));
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const u=x/w,v=y/h,base=.10+.32*(1-v);
  const roof=1.2*soft(v-.24,.062)*(.18+.82*soft(Math.sin((u+.03)*Math.PI*4),.49));
  const window=.78*soft(v-.48,.105)*soft(Math.sin((u+.11)*Math.PI),.28);
  const door=.48*soft(v-.57,.14)*soft(Math.sin((u-.57)*Math.PI),.16);
  const i=(y*w+x)*4;
  for(const [c,val] of [base+roof+window*.88+door,base+roof*.96+window+door*.79,base*1.2+roof*.89+window*1.22+door*.59,1].entries())data[i+c]=T.DataUtils.toHalfFloat(val);
 }
 const src=new T.DataTexture(data,w,h,T.RGBAFormat,T.HalfFloatType);
 src.mapping=T.EquirectangularReflectionMapping;src.needsUpdate=true;
 const gen=new T.PMREMGenerator(renderer),target=gen.fromEquirectangular(src);
 src.dispose();gen.dispose();
 const make=(color,metalness=.03,roughness=.62)=>new T.MeshStandardMaterial({color,metalness,roughness,envMap:target.texture,envMapIntensity:.87});
 const rough=new Uint8Array(64*128*4);let seed=43;
 for(let y=0;y<128;y++){
  seed=(seed*1664525+1013904223)>>>0;const base=135+(seed>>>27);
  for(let x=0;x<64;x++){const p=(y*64+x)*4;rough.set([base,base,base,255],p);}
 }
 const brush=new T.DataTexture(rough,64,128);brush.magFilter=T.LinearFilter;brush.minFilter=T.LinearMipmapLinearFilter;brush.generateMipmaps=true;brush.needsUpdate=true;
 const steel=make('#a5b4b8',.76,.46);steel.roughnessMap=brush;
 return {make,steel,brushedDark:make('#647780',.65,.37),polish:make('#d9e2e2',.91,.25)};
}

// Bake static parts by material to keep detailed equipment from turning into hundreds of draw calls.
export function shopKit(world){
 const root=new T.Group(), bins=new Map();
 world.add(root);
 const basis=new T.Vector3(0,1,0);
 function part(geometry,x,y,z,mat,{q=null,ry=0,dynamic=false,shadow=true}={}){
  if(dynamic){
   const m=new T.Mesh(geometry,mat);m.position.set(x,y,z);m.rotation.y=ry;if(q)m.quaternion.copy(q);
   m.castShadow=false;m.receiveShadow=true;root.add(m);return m;
  }
  if(geometry.index){const indexed=geometry;geometry=indexed.toNonIndexed();indexed.dispose();}
  if(q)geometry.applyQuaternion(q);else if(ry)geometry.rotateY(ry);
  geometry.translate(x,y,z);
  const key=mat.id+'|'+shadow;
  if(!bins.has(key))bins.set(key,{mat,shadow,geometries:[]});
  bins.get(key).geometries.push(geometry);
 }
 const box=(x,y,z,w,h,d,m,r=0,opts={})=>part(r?new RoundedBoxGeometry(w,h,d,1,r):new T.BoxGeometry(w,h,d),x,y,z,m,opts);
 const rod=(a,b,r,m,r2=r,n=20,opts={})=>{
  const A=new T.Vector3(...a),B=new T.Vector3(...b),d=B.clone().sub(A);
  if(d.lengthSq()<1e-8)return;
  const mid=A.addScaledVector(d,.5);
  part(new T.CylinderGeometry(r2,r,d.length(),n),mid.x,mid.y,mid.z,m,{...opts,q:new T.Quaternion().setFromUnitVectors(basis,d.normalize())});
 };
 const tank=(x,y,z,profile,m,n=56)=>part(new T.LatheGeometry(profile.map(([a,b])=>new T.Vector2(a,b)),n),x,y,z,m);
 const tube=(points,m,r=.038,bend=.13)=>{
  const v=points.map(p=>new T.Vector3(...p)),path=new T.CurvePath();
  let head=v[0];
  for(let i=1;i<v.length-1;i++){
   const [a,b,c]=v.slice(i-1,i+2),d=Math.min(bend,b.distanceTo(a)*.4,b.distanceTo(c)*.4);
   const start=b.clone().lerp(a,d/a.distanceTo(b)),end=b.clone().lerp(c,d/c.distanceTo(b));
   path.add(new T.LineCurve3(head,start));path.add(new T.QuadraticBezierCurve3(start,b,end));head=end;
  }
  path.add(new T.LineCurve3(head,v.at(-1)));
  part(new T.TubeGeometry(path,Math.max(16,Math.ceil(path.getLength()*23)),r,14),0,0,0,m);
 };
 const finish=()=>{
  for(const {mat,shadow,geometries} of bins.values()){
   const merged=mergeGeometries(geometries,false);
   if(!merged)throw Error('Peralatan: geometri tidak kompatibel.');
   const o=new T.Mesh(merged,mat);o.castShadow=shadow;o.receiveShadow=true;root.add(o);
   for(const g of geometries)g.dispose();
  }
  bins.clear();
 };
 return {part,box,rod,tank,tube,finish,root};
}
