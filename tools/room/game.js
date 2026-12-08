"use strict";
(() => {
 const M=PlantRoomModel,$=id=>document.getElementById(id);
 const descriptions={
   panel:{title:"Tren outlet",label:"Panel",x:-3.70, pin:[-3.69,1.73,-.68]},
   exchanger:{title:"Sensor & ΔP",label:"Heat exchanger",x:-.20,pin:[-.25,1.79,-.35]},
   pompa:{title:"Laju alir dingin",label:"Pompa",x:3.44,pin:[3.41,1.39,-.02]},
 };
 let state=M.create(), player={x:descriptions.panel.x,walking:false}, destination="panel", active="panel", last=null, dtBucket=0;
 const fmt=(x,n=1)=>x.toLocaleString("id-ID",{minimumFractionDigits:n,maximumFractionDigits:n});
 const pins=Object.entries(descriptions).map(([key,s])=>{
   function make(parent,cls) {
     const b=document.createElement("button");b.type="button";b.className=cls;b.textContent=s.label;b.onclick=()=>walk(key);parent.append(b);return b;
   }
   const element=make($("pins"),"hotspot"), nav=make($("walks"),"");
   return {key,x:s.pin[0],y:s.pin[1],z:s.pin[2],element,nav};
 });
 function walk(key){
   destination=key;
   if(active!==destination){player.walking=true;active=null;}
   update();
 }
 function update(){
   const a=active, d=descriptions[a??destination], shown=state.temp+state.bias;
   $("at").textContent=a?d.label.toUpperCase():"MENUJU "+d.label.toUpperCase();
   $("station").textContent=d.title;
   let hint="", primary="Jalan ke pompa", disabled=false;
   if(!a){ $("reading").textContent="–";$("detail").textContent="Jalan ke stasiun untuk ambil bacaan.";disabled=true; }
   else if(a==="panel"){
    $("reading").textContent=fmt(shown)+" °C";$("detail").textContent="Sensor panel • target latihan ≤ 62 °C";hint=state.mode==="test"?"Uji aktif; pantau perubahan sebelum menilai hasil.":"Ambil data awal, lalu cek aliran atau sensor pembanding.";
   }else if(a==="exchanger"){
    $("reading").textContent=fmt(state.temp)+" °C";$("detail").textContent="Sensor pembanding · ΔP sisi panas "+fmt(state.pressure)+" kPa";hint="Cocokkan bacaan ini dengan sensor panel.";
   }else{
    $("reading").textContent=fmt(state.flow,2)+" kg/s";$("detail").textContent="Laju alir sisi dingin";
    primary=state.mode==="test"?"Hentikan uji":"Jalankan uji aliran";
    const settled=state.testAt!==null&&state.t-state.testAt>=5;
    hint=state.mode==="test"?(settled?"Respons sudah cukup stabil untuk dibandingkan.":"Tunggu sekitar 5 detik, baru catat respons."):"Normal • Catat laju alir dan suhu awal sebelum uji.";
   }
   if(state.finished){hint="Shift diserahkan. Mulai lagi untuk mencoba rute lain.";disabled=true;}
   $("hint").textContent=hint;
   $("action").textContent=primary;$("action").disabled=disabled;$("sample").disabled=!a||state.finished;
   $("finish").disabled=state.finished||state.records.length===0;
   $("notes").readOnly=state.finished;
   const vs=state.samples.length?state.samples:[{indicated:state.initial}];
   const y=t=>Math.max(7,Math.min(89,13+(70-t)*64/14));
   const xs=vs.length===1?["37,"+y(vs[0].indicated),"311,"+y(vs[0].indicated)]:vs.map((v,i)=>(37+i/(vs.length-1)*274)+","+y(v.indicated));
   $("graph").setAttribute("points",xs.join(" "));
   $("graph").setAttribute("stroke",shown<=62?"#d9ef84":"#ffae6b");
   for(const p of pins){p.nav.setAttribute("aria-current",String(active===p.key));p.nav.className=active===p.key?"alt":"";}
 }
 $("action").onclick=()=>{
   if(active!=="pompa"){walk("pompa");return;}
   M.setTest(state,state.mode!=="test");update();
 };
 $("sample").onclick=()=>{
   if(!active)return;
   const item=M.record(state,active);
   if(!item)return;
   $("empty").hidden=true;
   const li=document.createElement("li");
   li.textContent=(item.m==="test"?"Uji":"Normal")+" · "+descriptions[active].label+" · panel "+fmt(item.outlet)+" °C"+
    (item.flow===undefined?"":" · aliran "+fmt(item.flow,2)+" kg/s")+
    (item.ref===undefined?"":" · sensor pembanding "+fmt(item.ref)+" °C · ΔP "+fmt(item.dp)+" kPa");
   $("log").append(li);update();
 };
 $("finish").onclick=()=>{
   const r=M.review(state);state.finished=true;
   $("review").hidden=false;$("review").textContent=r.result+(state.mode==="test"?" Catatan tambahan: shift diserahkan saat mode uji masih aktif.":"");
   update();$("review").setAttribute("tabindex","-1");$("review").focus();
 };
 function reset() {
   state=M.create($("scenario").value);player.x=descriptions.panel.x;player.walking=false;
   active=destination="panel";$("log").replaceChildren();$("empty").hidden=false;
   $("notes").value="";$("review").hidden=true;update();
 }
 $("scenario").onchange=reset;$("restart").onclick=reset;
 document.addEventListener("keydown",e=>{
   if(e.target.matches("input,textarea,select,button"))return;
   const ordered=["panel","exchanger","pompa"];const i=ordered.indexOf(destination);
   if(e.key==="ArrowLeft"&&i>0){e.preventDefault();walk(ordered[i-1]);}
   if(e.key==="ArrowRight"&&i<2){e.preventDefault();walk(ordered[i+1]);}
 });
 function frame(ms){
   const sec=ms/1000, dt=last===null?0:Math.min(.07,sec-last);last=sec;
   if(player.walking){
     const dx=descriptions[destination].x-player.x;
     if(Math.abs(dx)<dt*5.3 || window.matchMedia("(prefers-reduced-motion: reduce)").matches){player.x=descriptions[destination].x;player.walking=false;active=destination;update();}
     else player.x+=Math.sign(dx)*dt*5.3;
   }
   dtBucket+=dt;
   if(dtBucket>=.20){M.step(state,.20);dtBucket-=.20;update();}
   window.drawPlantRoom($("scene"),player,state,sec,pins);
   requestAnimationFrame(frame);
 }
 reset();requestAnimationFrame(frame);
})();
