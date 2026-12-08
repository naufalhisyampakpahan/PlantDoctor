"use strict";
window.drawPlantRoom = (() => {
  const tints = (hex,k) => {
    const n=parseInt(hex.slice(1),16);
    return 'rgb('+[n>>16,(n>>8)&255,n&255].map(c=>Math.min(255,Math.round(c*k))).join(',')+')';
  };
  function draw(canvas, player, state, animTime, pins) {
    const css = canvas.getBoundingClientRect(), dpr=Math.min(2,window.devicePixelRatio||1);
    const w=css.width,h=css.height;
    if (!w||!h) return;
    if(canvas.width!==Math.round(w*dpr)||canvas.height!==Math.round(h*dpr)){
      canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);
    }
    const ctx=canvas.getContext("2d");
    ctx.setTransform(dpr,0,0,dpr,0,0);
    const scale=Math.min(w/13.0,h/8.8);
    const project=(x,y,z) => [w*.51+scale*(x+.61*z),h*.56+scale*(.29*z-.36*x-.92*y)];
    const poly=(p,fill,stroke="#26322b")=>{
      ctx.beginPath();p.map(q=>project(...q)).forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));
      ctx.closePath();ctx.fillStyle=fill;ctx.fill();if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=1;ctx.stroke();}
    };
    const line=(p,color,thick=1)=>{
      ctx.beginPath();p.map(q=>project(...q)).forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));
      ctx.strokeStyle=color;ctx.lineWidth=thick;ctx.lineCap="round";ctx.stroke();
    };
    const label=(s,x,y,z,color="#c0d2bf",size=11)=>{
      const [a,b]=project(x,y,z);ctx.font="bold "+size+"px ui-monospace,monospace";ctx.fillStyle=color;ctx.fillText(s,a,b);
    };
    const box=(x,y,z,sx,sy,sz,color)=>{
      const a=x-sx/2,b=x+sx/2,c=z-sz/2,d=z+sz/2,e=y+sy;
      poly([[a,y,c],[a,y,d],[a,e,d],[a,e,c]],tints(color,.63));
      poly([[a,y,d],[b,y,d],[b,e,d],[a,e,d]],tints(color,.87));
      poly([[a,e,c],[a,e,d],[b,e,d],[b,e,c]],tints(color,1.16));
    };
    function tube(x,y,z,r,len,color){
      const n=16, ring=(xx,i)=>[xx,y+r*Math.cos(i/n*2*Math.PI),z+r*Math.sin(i/n*2*Math.PI)];
      for(let i=0;i<n;i++) {
        if(Math.sin((i+.5)/n*2*Math.PI)<-.1)continue;
        poly([ring(x,i),ring(x+len,i),ring(x+len,i+1),ring(x,i+1)],tints(color,.68+.39*(.5+.5*Math.cos((i+.5)/n*2*Math.PI))),null);
      }
      poly(Array.from({length:n},(_,i)=>ring(x,i)),tints(color,.74));
      poly(Array.from({length:n},(_,i)=>[x-.015,y+.61*(ring(x,i)[1]-y),z+.61*(ring(x,i)[2]-z)]),tints(color,.94));
    }
    ctx.fillStyle="#202a21";ctx.fillRect(0,0,w,h);
    poly([[-5.3,0,-2.7],[-5.3,2.65,-2.7],[5.2,2.65,-2.7],[5.2,0,-2.7]],"#39473a");
    poly([[-5.3,0,-2.7],[-5.3,2.65,-2.7],[-5.3,2.65,.7],[-5.3,0,.7]],"#314033");
    poly([[-5.3,0,-2.7],[-5.3,0,3.7],[5.2,0,3.7],[5.2,0,-2.7]],"#525a47");
    poly([[-5.3,0,3.7],[5.2,0,3.7],[5.2,-.18,3.7],[-5.3,-.18,3.7]],"#273429");
    for(let x=-5;x<=5;x++) line([[x,.006,-2.65],[x,.006,3.65]],"#465345");
    for(let z=-2.6;z<=3.6;z+=.86) line([[-5.22,.008,z],[5.15,.008,z]],"#465345");
    line([[-4.7,.013,2.72],[4.65,.013,2.72]],"#a19765",Math.max(1,scale*.04));
    for(let x=-4.8;x<4.7;x+=.5) line([[x,.014,2.72],[x+.26,.014,2.41]],"#a19765",Math.max(1,scale*.034));
    line([[-5.22,1.8,-2.68],[5.14,1.8,-2.68]],"#252f28",scale*.09);
    line([[-5.22,1.86,-2.665],[5.14,1.86,-2.665]],"#74816a",scale*.025);
    for(let i=-4;i<5;i+=2) {line([[i,.17,-2.66],[i,2.5,-2.66]],"#4b5947");box(i,2.02,-2.58,.26,.06,.18,"#b4a46d")}
    const fluid=state.mode==="test"?"#cfdb72":"#80b2a5";
    const hot=state.temp+state.bias>62?"#d18a66":"#aa9a66";
    line([[-1.85,.77,-1.7],[1.18,.77,-1.7],[1.18,.48,-.82],[4.25,.48,-.82]],"#2b4036",scale*.23);
    line([[-1.85,.79,-1.7],[1.18,.79,-1.7],[1.18,.50,-.82],[4.25,.50,-.82]],fluid,scale*.145);
    line([[-.96,1.34,-1.20],[-.96,1.34,-2.14],[3.8,1.34,-2.14]],hot,scale*.10);
    box(-3.7,0,-.82,1.55,.83,.85,"#526455");box(-3.7,.82,-.86,1.43,.13,.95,"#6d7a62");
    box(-3.7,.92,-1.0,1.23,.73,.29,"#344c41");box(-3.7,1.01,-.83,1.05,.48,.045,"#9ab474");
    line([[-4.18,1.14,-.79],[-3.91,1.22,-.79],[-3.56,1.15+(state.temp-58)*.015,-.79],[-3.2,1.24+(state.temp-58)*.015,-.79]],"#234535",1.4);
    label("BAY 04",-4.16,.65,-.37,"#d7dab3",Math.max(8,scale*.20));
    box(-.25,0,-.45,2.75,.19,1.18,"#475846");
    box(-1.14,.13,-.47,.20,.45,.86,"#74816a");box(.61,.13,-.47,.20,.45,.86,"#74816a");
    tube(-1.42,.87,-.45,.55,2.33,"#849187");tube(-1.46,.87,-.45,.57,.14,"#a7a994");tube(.73,.87,-.45,.57,.15,"#a7a994");
    box(-.55,1.36,-.57,.17,.29,.20,"#94aa8c");box(.31,1.36,-.38,.17,.28,.20,"#98ac8d");
    label("HX",-.47,1.12,.12,"#e0e4cc",Math.max(9,scale*.23));
    box(3.19,0,-.12,2.22,.19,1.18,"#485746");box(3.15,.19,-.11,1.69,.19,.81,"#5b6e59");
    tube(2.48,.69,-.12,.38,1.23,state.mode==="test"?"#a5ac62":"#738f75");
    tube(2.43,.69,-.12,.27,.11,"#4d6354");
    const [cx,cy]=project(2.4,.69,-.12);
    ctx.beginPath();ctx.arc(cx,cy,Math.max(2,scale*.102),0,2*Math.PI);ctx.fillStyle="#182e26";ctx.fill();
    ctx.strokeStyle=fluid;ctx.lineWidth=1.2;
    for(let x=0;x<3;x++){const a=animTime*state.flow*3+x*2.094;ctx.beginPath();ctx.moveTo(cx+Math.cos(a)*scale*.016,cy+Math.sin(a)*scale*.016);ctx.lineTo(cx+Math.cos(a)*scale*.10,cy+Math.sin(a)*scale*.10);ctx.stroke();}
    box(4.12,.17,-.19,.36,1.18,.40,"#655f42");box(4.12,.98,.025,.29,.15,.05,state.mode==="test"?"#dfe984":"#cbaa64");
    label("P-04",2.85,.41,.44,"#d7dab3",Math.max(8,scale*.19));
    const bob=player.walking?Math.abs(Math.sin(animTime*11))*.09:0;
    const [shx,shy]=project(player.x,.01,1.46);ctx.beginPath();ctx.ellipse(shx,shy,scale*.33,scale*.13,0,0,7);ctx.fillStyle="#121c154d";ctx.fill();
    box(player.x-.13,.02,1.45,.20,.32,.22,"#233f33");box(player.x+.13,.02,1.45,.20,.32,.22,"#233f33");
    box(player.x,.31+bob,1.45,.48,.43,.31,"#b3b666");box(player.x,.74+bob,1.45,.35,.23,.31,"#dac776");
    box(player.x,.80+bob,1.65,.28,.09,.07,"#e9d68a");
    for(const s of pins){const [x,y]=project(s.x,s.y,s.z);s.element.style.left=x+"px";s.element.style.top=y+"px";}
  }
  return draw;
})();
