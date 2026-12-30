/* Moodli HQ — rich interactive 3D model (Three.js).
   Isometric cutaway building modelled on the reference: furnished
   departments, people at desks, courtyard, reception, parking.
   Drag rotate, pinch/wheel zoom, tap a department to select it. */
(function(){
"use strict";
let renderer,scene,camera,raf,raycaster,zoneMeshes=[],highlightMesh=null;
let az=-0.62,pol=0.95,radius=72,target=null,pointers=new Map(),lastPinch=0,downPos=null,moved=0;
const HOME={az:-0.62,pol:0.95};
const ZONES={
 dev:      {x:-14,  z:-8.8,w:12, d:6.4,floor:0xdfe6ee,label:"DEVELOPMENT"},
 marketing:{x:-0.5, z:-8.8,w:11, d:6.4,floor:0xf3ead9,label:"MARKETING"},
 content:  {x:13.5, z:-8.8,w:13, d:6.4,floor:0xe9e2f2,label:"CONTENT & CREATIVE"},
 data:     {x:15.75,z:0,   w:8.5,d:6.4,floor:0xdfeeea,label:"DATA & ANALYSIS"},
 support:  {x:14.5, z:8.8, w:11, d:6.4,floor:0xe8efdd,label:"SUPPORT & SALES"},
 additional:{x:0,   z:8.8, w:14, d:6.4,floor:0xdcead9,label:"TRADING FLOOR"},
 reception:{x:-14.5,z:8.8, w:11, d:6.4,floor:0xf5efe2,label:"RECEPTION"},
 ceo:      {x:-17,  z:0,   w:6,  d:6.4,floor:0xead9bd,label:"CEO SUITE"},
 manager:  {x:-10,  z:0,   w:5,  d:6.4,floor:0xdfece2,label:"MANAGER"},
 meeting:  {x:-2.5, z:0,   w:7,  d:6.4,floor:0xeeeee6,label:"MEETING ROOM"}
};
/* ---------- procedural textures ---------- */
function canvasTex(w,h,draw,rx,ry){
 const c=document.createElement("canvas");c.width=w;c.height=h;
 draw(c.getContext("2d"),w,h);
 const t=new THREE.CanvasTexture(c);
 t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(rx||1,ry||1);
 t.anisotropy=4;if(THREE.SRGBColorSpace)t.colorSpace=THREE.SRGBColorSpace;
 return t;
}
const rnd=(s=>()=>((s=(s*16807)%2147483647)/2147483647))(1234567);
const TEX={};
function makeTextures(){
 TEX.wood=canvasTex(256,256,(g,w,h)=>{g.fillStyle="#b98a5b";g.fillRect(0,0,w,h);
  for(let y=0;y<h;y+=32){g.fillStyle=`hsl(${28+rnd()*8},${38+rnd()*14}%,${46+rnd()*10}%)`;
   g.fillRect(0,y,w,30);
   g.strokeStyle="rgba(90,55,25,.35)";for(let i=0;i<7;i++){g.beginPath();
    const yy=y+4+rnd()*24;g.moveTo(0,yy);g.bezierCurveTo(80,yy+rnd()*4-2,170,yy+rnd()*4-2,w,yy);g.stroke();}
   g.fillStyle="rgba(70,42,18,.7)";g.fillRect(0,y+30,w,2);
   g.fillRect(rnd()*w,y,2,32);}},3,3);
 TEX.carpet=canvasTex(128,128,(g,w,h)=>{g.fillStyle="#cfd4d8";g.fillRect(0,0,w,h);
  for(let i=0;i<2600;i++){g.fillStyle=`rgba(${90+rnd()*90|0},${95+rnd()*90|0},${100+rnd()*90|0},.5)`;
   g.fillRect(rnd()*w,rnd()*h,2,2);}},4,4);
 TEX.grass=canvasTex(128,128,(g,w,h)=>{g.fillStyle="#8fbc72";g.fillRect(0,0,w,h);
  for(let i=0;i<3200;i++){g.fillStyle=`hsl(${95+rnd()*35},${42+rnd()*30}%,${30+rnd()*24}%)`;
   g.fillRect(rnd()*w,rnd()*h,2,3);}},10,8);
 TEX.asphalt=canvasTex(128,128,(g,w,h)=>{g.fillStyle="#5d646c";g.fillRect(0,0,w,h);
  for(let i=0;i<1800;i++){g.fillStyle=`rgba(${140+rnd()*80|0},${145+rnd()*80|0},${150+rnd()*80|0},.45)`;
   g.fillRect(rnd()*w,rnd()*h,2,2);}},8,2);
 TEX.tile=canvasTex(128,128,(g,w,h)=>{g.fillStyle="#e9e6dc";g.fillRect(0,0,w,h);
  g.strokeStyle="#c9c3b2";g.lineWidth=3;
  for(let i=0;i<=w;i+=32){g.beginPath();g.moveTo(i,0);g.lineTo(i,h);g.stroke();
   g.beginPath();g.moveTo(0,i);g.lineTo(w,i);g.stroke();}},5,5);
 const screen=(bg,fn)=>canvasTex(256,160,(g,w,h)=>{g.fillStyle=bg;g.fillRect(0,0,w,h);fn(g,w,h);});
 TEX.code=screen("#0e1a2b",(g,w,h)=>{const cols=["#7dd3fc","#a5b4fc","#6ee7b7","#fca5a5","#e5e7eb","#fbbf24"];
  g.fillStyle="#16263d";g.fillRect(0,0,w,20);
  ["#f87171","#fbbf24","#34d399"].forEach((c,i)=>{g.fillStyle=c;g.beginPath();g.arc(14+i*18,10,5,0,7);g.fill();});
  for(let y=34;y<h-8;y+=13){let x=12+rnd()*36;const n=2+rnd()*4|0;
   for(let i=0;i<n;i++){const len=18+rnd()*52;g.fillStyle=cols[rnd()*cols.length|0];
    g.fillRect(x,y,len,6);x+=len+9;if(x>w-30)break;}}});
 TEX.chart=screen("#07130c",(g,w,h)=>{g.strokeStyle="rgba(110,231,183,.25)";
  for(let x=0;x<w;x+=32){g.beginPath();g.moveTo(x,0);g.lineTo(x,h);g.stroke();}
  for(let y=0;y<h;y+=26){g.beginPath();g.moveTo(0,y);g.lineTo(w,y);g.stroke();}
  for(let x=10;x<w-10;x+=16){const up=rnd()>.42,top=26+rnd()*80,len=22+rnd()*44;
   g.fillStyle=up?"#22c55e":"#ef4444";g.fillRect(x,top,9,len);
   g.fillRect(x+4,top-9,1.6,len+18);}
  g.strokeStyle="#facc15";g.lineWidth=3;g.beginPath();g.moveTo(0,h-30);
  for(let x=0;x<=w;x+=32)g.lineTo(x,h-30-rnd()*70);g.stroke();});
 TEX.dash=screen("#f4f7fb",(g,w,h)=>{g.fillStyle="#01694f";g.fillRect(0,0,w,26);
  g.fillStyle="#fff";g.font="800 14px Arial";g.fillText("MOODLI",10,18);
  for(let i=0;i<3;i++){g.fillStyle="#fff";g.fillRect(10+i*82,36,74,42);
   g.fillStyle=["#01694f","#f59e0b","#38bdf8"][i];g.fillRect(16+i*82,44,34,9);
   g.fillStyle="#cbd5e1";g.fillRect(16+i*82,60,56,6);}
  g.fillStyle="#fff";g.fillRect(10,88,w-20,60);
  g.strokeStyle="#01694f";g.lineWidth=3;g.beginPath();g.moveTo(14,138);
  for(let x=14;x<w-14;x+=26)g.lineTo(x,138-rnd()*42);g.stroke();});
 TEX.video=screen("#1b1030",(g,w,h)=>{const gr=g.createLinearGradient(0,0,w,h);
  gr.addColorStop(0,"#7c3aed");gr.addColorStop(1,"#ec4899");g.fillStyle=gr;g.fillRect(0,0,w,h);
  g.fillStyle="rgba(255,255,255,.92)";g.beginPath();g.arc(w/2,h/2,30,0,7);g.fill();
  g.fillStyle="#7c3aed";g.beginPath();g.moveTo(w/2-9,h/2-14);g.lineTo(w/2+16,h/2);
  g.lineTo(w/2-9,h/2+14);g.fill();
  g.fillStyle="rgba(0,0,0,.45)";g.fillRect(0,h-22,w,22);
  g.fillStyle="#fff";g.fillRect(10,h-13,w*.62,4);});
 TEX.board=canvasTex(256,160,(g,w,h)=>{g.fillStyle="#fdfdfa";g.fillRect(0,0,w,h);
  g.strokeStyle="#01694f";g.lineWidth=3;g.beginPath();g.moveTo(16,h-26);
  for(let x=16;x<w-16;x+=30)g.lineTo(x,h-26-rnd()*80);g.stroke();
  g.strokeStyle="#94a3b8";g.lineWidth=2;
  for(let y=24;y<70;y+=15){g.beginPath();g.moveTo(16,y);g.lineTo(90+rnd()*70,y);g.stroke();}
  g.fillStyle="#f59e0b";g.fillRect(w-58,18,40,40);g.fillStyle="#38bdf8";g.fillRect(w-58,66,40,40);});
 TEX.poster=canvasTex(128,170,(g,w,h)=>{const gr=g.createLinearGradient(0,0,0,h);
  gr.addColorStop(0,"#01694f");gr.addColorStop(1,"#0b3d2e");g.fillStyle=gr;g.fillRect(0,0,w,h);
  g.strokeStyle="#d4af37";g.lineWidth=5;g.beginPath();g.arc(w/2,58,30,0,7);g.stroke();
  g.fillStyle="#fff";g.font="900 25px Arial";g.textAlign="center";
  g.fillText("MOODLI",w/2,122);g.font="700 12px Arial";g.fillText("BUILD · GROW",w/2,144);});
}
/* ---------- materials & primitives ---------- */
const MATC={};
function mat(c,r,m){const k=c+"|"+(r==null?.85:r)+"|"+(m||0);
 if(!MATC[k])MATC[k]=new THREE.MeshStandardMaterial({color:c,roughness:r==null?.85:r,metalness:m||0});
 return MATC[k];}
function tmat(tex,c,r){return new THREE.MeshStandardMaterial({map:tex,color:c||0xffffff,roughness:r==null?.9:r});}
function box(p,x,y,z,w,h,d,c,r){const q=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),
 typeof c==="object"?c:mat(c,r));q.position.set(x,y,z);
 q.castShadow=true;q.receiveShadow=true;p.add(q);return q;}
function cyl(p,x,y,z,rt,rb,h,c,seg){const q=new THREE.Mesh(
 new THREE.CylinderGeometry(rt,rb,h,seg||16),typeof c==="object"?c:mat(c));
 q.position.set(x,y,z);q.castShadow=true;q.receiveShadow=true;p.add(q);return q;}
function sph(p,x,y,z,r,c,sy){const q=new THREE.Mesh(new THREE.SphereGeometry(r,16,13),mat(c,.95));
 q.position.set(x,y,z);if(sy)q.scale.y=sy;q.castShadow=true;p.add(q);return q;}
function plane(p,x,y,z,w,h,tex,ry){const q=new THREE.Mesh(new THREE.PlaneGeometry(w,h),
 new THREE.MeshBasicMaterial({map:tex}));q.position.set(x,y,z);if(ry)q.rotation.y=ry;p.add(q);return q;}
/* ---------- sprites: labels, avatars, nameplates ---------- */
function textSprite(lines,o){o=o||{};const fs=o.fs||40,pad=16;
 const c=document.createElement("canvas"),x=c.getContext("2d");
 x.font="800 "+fs+"px Arial";let w=0;
 lines.forEach(t=>w=Math.max(w,x.measureText(t).width));
 c.width=Math.ceil(w+pad*2);c.height=lines.length*(fs+7)+pad*1.4;
 const g=c.getContext("2d");
 if(o.bg){g.fillStyle=o.bg;const r=Math.min(18,c.height/2);g.beginPath();
  g.roundRect?g.roundRect(2,2,c.width-4,c.height-4,r):g.rect(2,2,c.width-4,c.height-4);g.fill();
  if(o.border){g.strokeStyle=o.border;g.lineWidth=4;g.stroke();}}
 g.font="800 "+fs+"px Arial";g.textAlign="center";g.textBaseline="middle";
 g.fillStyle=o.fg||"#1c2b24";
 lines.forEach((t,i)=>g.fillText(t,c.width/2,pad*.7+(fs+7)*i+fs/2));
 const tex=new THREE.CanvasTexture(c);tex.minFilter=THREE.LinearFilter;
 if(THREE.SRGBColorSpace)tex.colorSpace=THREE.SRGBColorSpace;
 const sp=new THREE.Sprite(new THREE.SpriteMaterial({map:tex,transparent:true,depthTest:false}));
 const s=o.scale||.0085;sp.scale.set(c.width*s,c.height*s,1);sp.renderOrder=30;return sp;}
function avatarSprite(person){
 const S=256,c=document.createElement("canvas");c.width=c.height=S;
 const g=c.getContext("2d");
 const ring=()=>{g.beginPath();g.arc(S/2,S/2,S/2-9,0,7);
  g.strokeStyle=person.gold?"#d4af37":"#ffffff";g.lineWidth=person.gold?18:13;g.stroke();
  g.beginPath();g.arc(S-54,S-54,31,0,7);
  g.fillStyle=person.presence==="online"?"#22c55e":person.presence==="busy"?"#f59e0b":"#9ca3af";
  g.fill();g.strokeStyle="#fff";g.lineWidth=8;g.stroke();};
 const finish=()=>{const tex=new THREE.CanvasTexture(c);tex.minFilter=THREE.LinearFilter;
  if(THREE.SRGBColorSpace)tex.colorSpace=THREE.SRGBColorSpace;
  const sp=new THREE.Sprite(new THREE.SpriteMaterial({map:tex,transparent:true,depthTest:false}));
  sp.scale.set(1.7,1.7,1);sp.renderOrder=25;return sp;};
 if(person.vacancy){
  g.beginPath();g.arc(S/2,S/2,S/2-11,0,7);g.fillStyle="rgba(255,255,255,.94)";g.fill();
  g.setLineDash([17,13]);g.strokeStyle="#7d9687";g.lineWidth=10;g.stroke();
  g.fillStyle="#7d9687";g.font="800 132px Arial";g.textAlign="center";g.textBaseline="middle";
  g.fillText("+",S/2,S/2+6);return finish();}
 if(person.avatar){const img=new Image(),sp=finish();
  img.onload=()=>{g.save();g.beginPath();g.arc(S/2,S/2,S/2-9,0,7);g.clip();
   const s=Math.min(img.width,img.height);
   g.drawImage(img,(img.width-s)/2,0,s,s,0,0,S,S);g.restore();ring();
   sp.material.map.needsUpdate=true;};
  img.src=person.avatar;return sp;}
 g.beginPath();g.arc(S/2,S/2,S/2-9,0,7);
 g.fillStyle=person.gold?"#8a6d1f":"#01694f";g.fill();
 g.fillStyle="#fff";g.font="800 104px Arial";g.textAlign="center";g.textBaseline="middle";
 g.fillText(person.initials||"?",S/2,S/2+4);ring();return finish();}
/* ---------- people ---------- */
const SKIN=[0x8d5a3b,0x6f4428,0xa06a42,0x5d3a22,0xb57e56];
const SHIRT=[0x01694f,0x2563eb,0x7c3aed,0xdb2777,0xea580c,0x0f766e,0x334155,0xb91c1c,0xf59e0b,0x0891b2];
let personIdx=0;
function person(p,x,z,rotY,seated,shirt){
 const i=personIdx++,g=new THREE.Group();g.position.set(x,0,z);g.rotation.y=rotY||0;p.add(g);
 const skin=SKIN[i%SKIN.length],top=shirt||SHIRT[i%SHIRT.length],
  pants=[0x27324a,0x3f3a33,0x1f2937,0x5b4a36][i%4],hair=[0x14100d,0x241a12,0x0c0c0c,0x3a2a1a][i%4];
 if(seated){
  box(g,0,.86,.06,.52,.72,.34,top,.8);                       // torso
  sph(g,0,1.48,.02,.235,skin);                               // head
  const hr=sph(g,0,1.56,-.035,.245,hair,.82);hr.scale.z=.94; // hair
  [-1,1].forEach(s=>{const a=box(g,s*.34,.92,-.22,.15,.15,.62,top,.8);a.rotation.x=.5;
   sph(g,s*.34,.78,-.5,.09,skin);                            // hands to keyboard
   box(g,s*.17,.5,-.18,.19,.17,.66,pants,.85);               // thighs
   box(g,s*.17,.24,-.48,.17,.48,.17,pants,.85);              // shins
   box(g,s*.17,.05,-.56,.19,.1,.34,0xf8fafc,.6);});          // shoes
 }else{
  box(g,0,1.06,0,.52,.78,.34,top,.8);
  sph(g,0,1.72,0,.235,skin);
  const hr=sph(g,0,1.8,-.035,.245,hair,.82);hr.scale.z=.94;
  [-1,1].forEach(s=>{const a=box(g,s*.35,1.02,.02,.15,.72,.16,top,.8);a.rotation.z=s*.1;
   sph(g,s*.39,.62,.02,.09,skin);
   box(g,s*.16,.38,0,.2,.76,.21,pants,.85);
   box(g,s*.16,.05,-.06,.2,.1,.36,0xf8fafc,.6);});
 }
 return g;
}
/* ---------- furniture ---------- */
function chair(p,x,z,rotY,c){
 const g=new THREE.Group();g.position.set(x,0,z);g.rotation.y=rotY||0;p.add(g);
 const col=c||0x2f3a4a;
 box(g,0,.52,0,.68,.1,.64,col,.75);
 const bk=box(g,0,1.02,.34,.66,.98,.1,col,.75);bk.rotation.x=.1;
 box(g,0,1.42,.4,.4,.2,.09,col,.75);
 [-1,1].forEach(s=>{box(g,s*.38,.72,.02,.08,.07,.5,0x1f2937,.6);
  box(g,s*.38,.58,.2,.07,.26,.07,0x1f2937,.6);});
 cyl(g,0,.27,0,.055,.055,.48,0x9aa5b1,10);
 for(let i=0;i<5;i++){const a=i/5*Math.PI*2;
  const leg=box(g,Math.sin(a)*.24,.06,Math.cos(a)*.24,.09,.06,.5,0x4b5563,.5);
  leg.rotation.y=a;sph(g,Math.sin(a)*.46,.07,Math.cos(a)*.46,.07,0x111827);}
 return g;
}
function monitor(p,x,y,z,tex,rotY,w){
 const g=new THREE.Group();g.position.set(x,y,z);g.rotation.y=rotY||0;p.add(g);
 const W=w||1.05;
 box(g,0,0,0,W,W*.62,.055,0x161d27,.35);
 plane(g,0,0,.033,W-.09,W*.62-.09,tex);
 box(g,0,-W*.42,.02,.1,W*.3,.07,0x2b3440,.5);
 box(g,0,-W*.58,.05,.44,.045,.3,0x2b3440,.5);
 return g;
}
function deskUnit(p,x,z,rotY,personData,tex,opts){
 opts=opts||{};
 const g=new THREE.Group();g.position.set(x,0,z);g.rotation.y=rotY||0;p.add(g);
 const W=opts.w||2.2;
 box(g,0,.79,0,W,.09,.98,tmat(TEX.wood,opts.top||0xffffff,.55));
 box(g,-W/2+.07,.38,0,.1,.76,.88,0x4b5563,.5);
 box(g,W/2-.07,.38,0,.1,.76,.88,0x4b5563,.5);
 box(g,0,.66,-.4,W-.2,.3,.06,0x39424f,.6);                  // cable tray
 if(opts.dual){monitor(g,-.42,1.34,-.3,tex,.16,.92);monitor(g,.46,1.34,-.3,tex,-.16,.92);}
 else monitor(g,opts.monX||0,1.36,-.3,tex,0,1.12);
 box(g,0,.86,.16,.86,.035,.3,0x222a35,.5);                  // keyboard
 for(let r=0;r<3;r++)for(let i=0;i<11;i++)
  box(g,-.36+i*.072,.885,.08+r*.08,.055,.012,.05,0x475569,.5);
 const ms=sph(g,.58,.87,.16,.075,0x222a35,.55);ms.scale.z=1.35; // mouse
 box(g,-.72,.845,.24,.34,.02,.44,0xffffff,.95);             // papers
 box(g,-.72,.86,.24,.28,.012,.36,0xe2e8f0,.95);
 cyl(g,.82,.92,-.05,.075,.065,.17,opts.mug||0x01694f,12);   // mug
 box(g,.82,.845,-.05,.2,.02,.2,0xd6c7a8,.8);
 if(opts.lamp){cyl(g,-W/2+.22,.86,-.3,.11,.13,.05,0x1f2937,12);
  const arm=cyl(g,-W/2+.3,1.14,-.3,.025,.025,.6,0x1f2937,8);arm.rotation.z=.35;
  const shade=cyl(g,-W/2+.42,1.42,-.3,.07,.13,.2,0xf59e0b,14);shade.rotation.z=.5;}
 if(opts.plant)plant(g,W/2-.24,.84,-.32,.55);
 chair(g,0,.92,Math.PI,opts.chair);
 if(personData&&!personData.vacancy)person(g,0,.88,Math.PI,true,opts.shirt);
 if(personData){
  const av=avatarSprite(personData);av.position.set(0,2.62,.62);g.add(av);
  const plate=personData.gold
   ?textSprite(["Boss vyson","CEO / FOUNDER"],{fs:44,bg:"#d4af37",border:"#8a6d1f",fg:"#4a3705",scale:.009})
   :personData.vacancy
   ?textSprite(["VACANCY"],{fs:40,bg:"rgba(255,255,255,.94)",border:"#9db3a6",fg:"#5b7267",scale:.009})
   :textSprite([personData.name,(personData.role||"").slice(0,26)],
     {fs:40,bg:"#ffffff",border:"#01694f",fg:"#17352a",scale:.009});
  plate.position.set(0,1.82,.68);g.add(plate);
 }
 return g;
}
function plant(p,x,y,z,s){
 s=s||1;const g=new THREE.Group();g.position.set(x,y,z);p.add(g);
 cyl(g,0,.2*s,0,.24*s,.18*s,.4*s,0xb0653f,14);
 cyl(g,0,.55*s,0,.035*s,.05*s,.4*s,0x5d7a45,8);
 for(let i=0;i<7;i++){const a=i/7*Math.PI*2;
  const leaf=sph(g,Math.cos(a)*.26*s,(.85+ (i%3)*.14)*s,Math.sin(a)*.26*s,.24*s,
   [0x4e8f4a,0x5da355,0x3f7d3c][i%3],1.25);leaf.rotation.z=Math.cos(a)*.5;}
 sph(g,0,1.12*s,0,.3*s,0x54964e,1.2);
 return g;
}
function tree(p,x,z,s){
 s=s||1;const g=new THREE.Group();g.position.set(x,0,z);p.add(g);
 cyl(g,0,.65*s,0,.1*s,.16*s,1.3*s,0x6f4a2c,10);
 [[0,1.85,0,.78],[.52,1.5,.2,.55],[-.5,1.58,-.14,.58],[.12,1.42,.5,.48],[-.2,2.25,.1,.52]]
  .forEach(([dx,y,dz,r],i)=>sph(g,dx*s,y*s,dz*s,r*s,[0x558f4e,0x639f57,0x487f42][i%3],.92));
 return g;
}
function sofa(p,x,z,rotY,c,w){
 const g=new THREE.Group();g.position.set(x,0,z);g.rotation.y=rotY||0;p.add(g);
 w=w||2.1;
 box(g,0,.42,0,w,.5,.92,c,.92);
 box(g,0,.92,.42,w,.85,.24,c,.92);
 [-1,1].forEach(s=>box(g,s*(w/2-.14),.72,0,.3,.72,.95,c,.92));
 const n=Math.max(2,Math.round(w/1.05));
 for(let i=0;i<n;i++){const cx=-w/2+(i+.5)*(w/n);
  box(g,cx,.7,-.04,w/n-.1,.16,.78,c,.95);
  const cu=box(g,cx,.98,.28,w/n-.14,.52,.16,c,.95);cu.rotation.x=-.14;}
 box(g,-w/4,.86,.14,.42,.42,.14,0xd4af37,.9).rotation.z=.18;
 box(g,w/4,.86,.14,.42,.42,.14,0xf3ead9,.9).rotation.z=-.15;
 return g;
}
function shelf(p,x,z,rotY,w){
 const g=new THREE.Group();g.position.set(x,0,z);g.rotation.y=rotY||0;p.add(g);
 w=w||1.7;
 [-1,1].forEach(s=>box(g,s*(w/2-.05),1.05,0,.1,2.1,.42,0x6f4525,.7));
 box(g,0,2.13,0,w,.09,.46,0x6f4525,.7);
 const cols=[0xb91c1c,0x2563eb,0x01694f,0xf59e0b,0x7c3aed,0x0f766e,0xdb2777,0x334155];
 [.12,.66,1.2,1.74].forEach(y=>{box(g,0,y,0,w,.07,.42,0x7c5230,.7);
  let bx=-w/2+.18;
  while(bx<w/2-.24){if(rnd()>.82){bx+=.3;continue;}
   const bw=.09+rnd()*.07,bh=.34+rnd()*.12;
   box(g,bx+bw/2,y+bh/2+.04,0,bw,bh,.3,cols[rnd()*cols.length|0],.85);bx+=bw+.015;}});
 return g;
}
function whiteboard(p,x,y,z,w,tex,rotY){
 const g=new THREE.Group();g.position.set(x,y,z);g.rotation.y=rotY||0;p.add(g);
 box(g,0,0,0,w+.12,w*.62+.12,.06,0x9aa5b1,.4);
 plane(g,0,0,.04,w,w*.62,tex||TEX.board);
 box(g,0,-w*.34,.08,w*.5,.05,.1,0xcbd5e1,.5);
 return g;
}
function wallScreen(p,x,y,z,w,tex,rotY){
 const g=new THREE.Group();g.position.set(x,y,z);g.rotation.y=rotY||0;p.add(g);
 box(g,0,0,0,w+.1,w*.6+.1,.08,0x111827,.35);
 plane(g,0,0,.05,w,w*.6,tex);
 return g;
}
function rug(p,x,z,w,d,c){
 const q=box(p,x,.3,z,w,.035,d,tmat(TEX.carpet,c,.98));q.castShadow=false;return q;
}
/* ---------- architecture ---------- */
function walls(p,r){
 const H=2.6,T=.15;
 const glass=new THREE.MeshStandardMaterial({color:0xaed8e8,transparent:true,opacity:.3,
  roughness:.12,metalness:.15});
 const solid=mat(0xf5f1e8,.92),frame=mat(0x8b979e,.45,.35);
 const mk=(x,z,w,d,m)=>{const q=box(p,x,H/2+.18,z,w,H,d,m);q.castShadow=false;return q;};
 mk(r.x,r.z-r.d/2,r.w,T,solid);                              // back solid
 mk(r.x-r.w/2,r.z,T,r.d,glass);
 mk(r.x+r.w/2,r.z,T,r.d,glass);
 mk(r.x,r.z+r.d/2,r.w,T,glass);                              // glass front
 // mullions + rails
 const n=Math.max(2,Math.round(r.w/2.3));
 for(let i=0;i<=n;i++){const x=r.x-r.w/2+i*(r.w/n);
  box(p,x,H/2+.18,r.z+r.d/2,.09,H,.09,frame);
  box(p,x,H/2+.18,r.z-r.d/2,.09,H,.09,frame);}
 const m=Math.max(2,Math.round(r.d/2.3));
 for(let i=0;i<=m;i++){const z=r.z-r.d/2+i*(r.d/m);
  box(p,r.x-r.w/2,H/2+.18,z,.09,H,.09,frame);
  box(p,r.x+r.w/2,H/2+.18,z,.09,H,.09,frame);}
 [r.z-r.d/2,r.z+r.d/2].forEach(z=>{box(p,r.x,H+.22,z,r.w+.1,.13,.2,frame);
  box(p,r.x,.24,z,r.w+.1,.12,.2,frame);});
 [r.x-r.w/2,r.x+r.w/2].forEach(x=>{box(p,x,H+.22,r.z,.2,.13,r.d+.1,frame);
  box(p,x,.24,r.z,.2,.12,r.d+.1,frame);});
 // windows on back wall
 const wn=Math.max(1,Math.round(r.w/2.6));
 for(let i=0;i<wn;i++){const x=r.x-r.w/2+(i+.5)*(r.w/wn);
  const win=box(p,x,1.72,r.z-r.d/2+.09,1.5,1.25,.05,
   new THREE.MeshStandardMaterial({color:0xcfe9f5,roughness:.15,metalness:.2,
    emissive:0x9fc8dd,emissiveIntensity:.35}));
  win.castShadow=false;
  box(p,x,1.72,r.z-r.d/2+.13,.06,1.25,.04,frame);
  box(p,x,1.72,r.z-r.d/2+.13,1.5,.06,.04,frame);}
}
function car(p,x,z,rotY,c){
 const g=new THREE.Group();g.position.set(x,0,z);g.rotation.y=rotY||0;p.add(g);
 const body=mat(c,.3,.55);
 box(g,0,.48,0,2.5,.52,1.14,body);
 box(g,1.08,.52,0,.5,.4,1.06,body);
 const cab=box(g,-.12,.92,0,1.35,.5,1.02,
  new THREE.MeshStandardMaterial({color:0x1c2b3a,roughness:.15,metalness:.4}));
 box(g,-.12,1.2,0,1.22,.07,.96,body);
 [[-.82,.56],[.86,.56],[-.82,-.56],[.86,-.56]].forEach(([dx,dz])=>{
  const w=cyl(g,dx,.32,dz,.32,.32,.2,0x111827,18);w.rotation.x=Math.PI/2;
  const hub=cyl(g,dx,.32,dz+(dz>0?.11:-.11),.15,.15,.03,0xd1d5db,14);hub.rotation.x=Math.PI/2;});
 box(g,1.34,.55,.36,.06,.16,.34,0xfde68a,.3);box(g,1.34,.55,-.36,.06,.16,.34,0xfde68a,.3);
 box(g,-1.27,.58,.36,.05,.14,.32,0xdc2626,.3);box(g,-1.27,.58,-.36,.05,.14,.32,0xdc2626,.3);
 return g;
}
function bike(p,x,z,rotY,c){
 const g=new THREE.Group();g.position.set(x,0,z);g.rotation.y=rotY||0;p.add(g);
 [-.42,.42].forEach(dx=>{const w=new THREE.Mesh(new THREE.TorusGeometry(.34,.035,8,22),mat(0x1f2937,.6));
  w.position.set(dx,.36,0);w.castShadow=true;g.add(w);});
 const bar=(x1,y1,x2,y2)=>{const len=Math.hypot(x2-x1,y2-y1);
  const q=cyl(g,(x1+x2)/2,(y1+y2)/2,0,.03,.03,len,c,8);q.rotation.z=Math.atan2(y2-y1,x2-x1)-Math.PI/2;};
 bar(-.42,.36,-.12,.82);bar(-.12,.82,.34,.86);bar(.34,.86,.42,.36);
 bar(-.42,.36,0,.38);bar(0,.38,.34,.86);bar(0,.38,-.12,.82);
 box(g,-.16,.88,0,.3,.06,.16,0x1f2937,.7);
 const hb=cyl(g,.36,.94,0,.025,.025,.44,0x6b7280,8);hb.rotation.x=Math.PI/2;
 return g;
}
/* ---------- department furnishing ---------- */
function furnish(id,r,root,seats){
 const S=i=>seats[i]||null;
 if(id==="ceo"){
  rug(root,r.x,r.z+.5,4.9,5.6,0x8a6d3b);
  const d=deskUnit(root,r.x,r.z-1.9,0,S(0),TEX.dash,{w:2.7,dual:true,lamp:true,plant:true,
   top:0xd8b98a,chair:0x5b3a22,shirt:0x14532d,mug:0xd4af37});
  // gold name board standing on the CEO desk
  const board=box(d,0,1.02,.44,1.7,.42,.07,
   new THREE.MeshStandardMaterial({color:0xd4af37,roughness:.28,metalness:.75}));
  board.rotation.x=-.12;
  const bt=textSprite(["Boss vyson — CEO / Founder"],
   {fs:40,fg:"#4a3705",scale:.0062});
  bt.position.set(0,1.05,.56);d.add(bt);
  box(root,r.x,.42,r.z+.3,1.9,.34,1.0,0x6f4525,.6);       // coffee table
  box(root,r.x-.4,.62,r.z+.3,.5,.05,.36,0xffffff,.9);
  cyl(root,r.x+.45,.66,r.z+.2,.09,.08,.14,0xd4af37,12);
  sofa(root,r.x,r.z+2.05,Math.PI,0x7c4a2d,3.1);
  chair(root,r.x-2.25,r.z+.3,Math.PI/2,0x8a5a33);
  chair(root,r.x+2.25,r.z+.3,-Math.PI/2,0x8a5a33);
  shelf(root,r.x+2.15,r.z-2.7,0,1.5);
  shelf(root,r.x-2.2,r.z-2.7,0,1.3);
  plant(root,r.x+2.4,.18,r.z+2.6,1.25);
  plant(root,r.x-2.45,.18,r.z+2.6,1.05);
  whiteboard(root,r.x,1.8,r.z-r.d/2+.22,2.4,TEX.poster);
  wallScreen(root,r.x+2.72,1.85,r.z-.9,1.7,TEX.dash,-Math.PI/2);
  cyl(root,r.x+2.35,.55,r.z+1.35,.34,.3,.75,0x3f3a33,14);      // side cabinet
  sph(root,r.x+2.35,1.15,r.z+1.35,.3,0x38bdf8,.92);            // globe
 }else if(id==="manager"){
  rug(root,r.x,r.z+.3,4.0,5.2,0x9db8a4);
  deskUnit(root,r.x,r.z-1.7,0,S(0),TEX.dash,{dual:true,lamp:true,plant:true,chair:0x14532d});
  sofa(root,r.x,r.z+2.1,Math.PI,0x2f5d4a,2.6);
  shelf(root,r.x-1.85,r.z-2.65,0,1.1);
  plant(root,r.x+1.9,.18,r.z+2.5,1.05);
  whiteboard(root,r.x+.5,1.8,r.z-r.d/2+.22,2.0,TEX.board);
 }else if(id==="meeting"){
  rug(root,r.x,r.z,6.0,5.0,0xa8b6ad);
  box(root,r.x,.76,r.z,4.7,.12,2.2,tmat(TEX.wood,0xe8d3ae,.5));
  [-2.1,2.1].forEach(dx=>box(root,r.x+dx,.38,r.z,.16,.76,1.9,0x6f4525,.6));
  [-1.7,0,1.7].forEach((dx,i)=>{
   chair(root,r.x+dx,r.z-1.85,0,[0x334155,0x01694f,0x334155][i]);
   chair(root,r.x+dx,r.z+1.85,Math.PI,[0x334155,0x7c3aed,0x334155][i]);
   box(root,r.x+dx,.85,r.z-.65,.42,.03,.3,0xffffff,.95);
   box(root,r.x+dx,.85,r.z+.65,.42,.03,.3,0xffffff,.95);
   cyl(root,r.x+dx+.32,.9,r.z-.3,.06,.055,.13,SHIRT[i*3%SHIRT.length],10);});
  chair(root,r.x-2.95,r.z,Math.PI/2,0x14532d);
  chair(root,r.x+2.95,r.z,-Math.PI/2,0x334155);
  person(root,r.x,r.z-1.82,0,true,0x2563eb);
  person(root,r.x+1.7,r.z+1.82,Math.PI,true,0xdb2777);
  wallScreen(root,r.x,1.9,r.z-r.d/2+.24,3.4,TEX.dash);
  whiteboard(root,r.x-r.w/2+.24,1.8,r.z,2.4,TEX.board,Math.PI/2);
  plant(root,r.x+r.w/2-.45,.18,r.z+r.d/2-.45,1.05);
  plant(root,r.x-r.w/2+.45,.18,r.z-r.d/2+.45,.9);
 }else if(id==="dev"){
  // two bench rows of workstations + server wall
  const spots=[[-3.9,-1.35],[0,-1.35],[3.9,-1.35],
               [-3.9,1.7],[0,1.7],[3.9,1.7]];
  spots.forEach(([dx,dz],i)=>{
   const personData=i===1?S(0):i===4?S(1):null;
   deskUnit(root,r.x+dx,r.z+dz,dz<0?0:Math.PI,personData,TEX.code,
    {w:2.3,dual:i%2===0,plant:i%3===0,lamp:i===3,chair:0x243447});});
  for(let i=0;i<4;i++){const sx=r.x-5.35+i*1.05;
   box(root,sx,1.28,r.z-r.d/2+.55,.92,2.35,.72,0x1d2a3d,.45);
   for(let j=0;j<6;j++){box(root,sx,0.45+j*.34,r.z-r.d/2+.93,.74,.2,.04,0x2c3e57,.4);
    box(root,sx-.26,0.45+j*.34,r.z-r.d/2+.96,.07,.07,.03,
     [0x38bdf8,0x4ade80,0xfbbf24][(i+j)%3],.3);}}
  whiteboard(root,r.x+3.6,1.85,r.z-r.d/2+.22,3.2,TEX.board);
  plant(root,r.x+r.w/2-.5,.18,r.z+r.d/2-.5,1.1);
  plant(root,r.x-r.w/2+.5,.18,r.z+r.d/2-.5,.95);
  sofa(root,r.x+5.15,r.z+1.6,-Math.PI/2,0x334155,2.2);
 }else if(id==="marketing"){
  rug(root,r.x,r.z+.4,8.6,5.0,0xd9c39a);
  const spots=[[-3.6,-1.35],[0,-1.35],[3.6,-1.35],[-1.9,1.7],[1.9,1.7]];
  spots.forEach(([dx,dz],i)=>{
   deskUnit(root,r.x+dx,r.z+dz,dz<0?0:Math.PI,i===3?S(0):null,
    i%2?TEX.video:TEX.dash,{dual:i===1,plant:i===0,lamp:i===4,chair:0x7c4a2d});});
  whiteboard(root,r.x-2.6,1.88,r.z-r.d/2+.22,3.6,TEX.board);
  wallScreen(root,r.x+3.1,1.9,r.z-r.d/2+.24,2.8,TEX.video);
  sofa(root,r.x+4.55,r.z+1.7,-Math.PI/2,0xd97706,2.3);
  plant(root,r.x-r.w/2+.5,.18,r.z+r.d/2-.5,1.1);
  cyl(root,r.x-4.3,.34,r.z+1.9,.52,.58,.68,0xdb2777,18);     // beanbags
  cyl(root,r.x-3.0,.3,r.z+2.2,.46,.52,.6,0x38bdf8,18);
 }else if(id==="content"){
  rug(root,r.x-.6,r.z+.3,10.4,5.2,0xb9a8d9);
  deskUnit(root,r.x-4.1,r.z-1.45,0,S(0),TEX.video,{w:2.5,dual:true,plant:true,lamp:true,chair:0x5b21b6});
  deskUnit(root,r.x-.4,r.z-1.45,0,null,TEX.video,{w:2.4,chair:0x5b21b6});
  deskUnit(root,r.x-2.4,r.z+1.8,Math.PI,null,TEX.dash,{w:2.4,plant:true,chair:0x334155});
  // studio corner: backdrop, ring light, camera tripod
  box(root,r.x+r.w/2-.35,1.35,r.z+.9,.08,2.6,3.4,0x1f2430,.9);
  const ring=new THREE.Mesh(new THREE.TorusGeometry(.42,.05,10,28),
   new THREE.MeshBasicMaterial({color:0xfff7d6}));
  ring.position.set(r.x+4.4,1.75,r.z+1.1);ring.rotation.y=Math.PI/2;root.add(ring);
  cyl(root,r.x+4.4,.72,r.z+1.1,.035,.035,1.45,0x1f2937,8);
  box(root,r.x+2.2,1.28,r.z+1.6,.5,.34,.7,0x111827,.4);       // camera
  cyl(root,r.x+2.2,1.28,r.z+1.18,.13,.15,.22,0x243447,14).rotation.x=Math.PI/2;
  [-.3,0,.3].forEach(a=>{const leg=cyl(root,r.x+2.2+Math.sin(a)*.3,.55,r.z+1.6+Math.cos(a)*.18,
   .03,.03,1.15,0x374151,8);leg.rotation.z=a;});
  wallScreen(root,r.x-3.2,1.95,r.z-r.d/2+.24,3.4,TEX.video);
  whiteboard(root,r.x+2.6,1.85,r.z-r.d/2+.22,2.6,TEX.board);
  cyl(root,r.x-5.2,.34,r.z+2.0,.52,.58,.68,0x8b5cf6,18);
  cyl(root,r.x-3.9,.3,r.z+2.35,.45,.5,.6,0xf59e0b,18);
  plant(root,r.x-r.w/2+.5,.18,r.z-r.d/2+.5,.95);
 }else if(id==="data"){
  const spots=[[-2.15,-1.4],[2.15,-1.4],[-2.15,1.7],[2.15,1.7]];
  spots.forEach(([dx,dz],i)=>{
   deskUnit(root,r.x+dx,r.z+dz,dz<0?0:Math.PI,i===1?S(0):null,
    i%2?TEX.chart:TEX.dash,{w:2.35,dual:true,plant:i===2,chair:0x0f766e});});
  wallScreen(root,r.x-2.0,1.95,r.z-r.d/2+.24,3.2,TEX.chart);
  wallScreen(root,r.x+2.0,1.95,r.z-r.d/2+.24,3.2,TEX.dash);
  whiteboard(root,r.x+r.w/2-.24,1.85,r.z+.4,2.6,TEX.board,-Math.PI/2);
  plant(root,r.x-r.w/2+.45,.18,r.z+r.d/2-.45,1.0);
 }else if(id==="support"){
  const spots=[[-3.7,-1.4],[0,-1.4],[3.7,-1.4],[-2.0,1.7],[2.0,1.7]];
  spots.forEach(([dx,dz],i)=>{
   deskUnit(root,r.x+dx,r.z+dz,dz<0?0:Math.PI,i===3?S(0):null,TEX.dash,
    {plant:i===1,lamp:i===4,chair:0x3f6212});});
  // headsets on two desks
  [[-3.7,-1.4],[3.7,-1.4]].forEach(([dx,dz])=>{
   const hs=new THREE.Mesh(new THREE.TorusGeometry(.17,.035,8,20,Math.PI),mat(0x111827,.5));
   hs.position.set(r.x+dx+.72,.92,r.z+dz+.25);hs.rotation.x=Math.PI/2;root.add(hs);});
  whiteboard(root,r.x-2.7,1.88,r.z-r.d/2+.22,3.6,TEX.board);
  wallScreen(root,r.x+3.0,1.92,r.z-r.d/2+.24,3.0,TEX.dash);
  sofa(root,r.x-3.9,r.z+2.0,Math.PI,0x65a30d,2.4);
  plant(root,r.x+r.w/2-.5,.18,r.z+r.d/2-.5,1.1);
  shelf(root,r.x+r.w/2-.55,r.z+1.6,-Math.PI/2,1.8);
 }else if(id==="additional"){ // trading floor
  const spots=[[-4.7,-1.4],[0,-1.4],[4.7,-1.4],
               [-4.7,1.7],[0,1.7],[4.7,1.7]];
  spots.forEach(([dx,dz],i)=>{
   const personData=i===3?S(0):i===4?S(1):null;
   deskUnit(root,r.x+dx,r.z+dz,dz<0?0:Math.PI,personData,TEX.chart,
    {w:2.5,dual:true,plant:i===2,chair:0x14532d});});
  for(let i=0;i<3;i++)wallScreen(root,r.x-4.6+i*4.6,2.0,r.z-r.d/2+.24,3.9,TEX.chart);
  const tick=textSprite(["USDJPY  EURUSD  XAUUSD  GBPUSD"],
   {fs:36,bg:"#052e16",fg:"#4ade80",scale:.008});
  tick.position.set(r.x,3.35,r.z-r.d/2+.4);root.add(tick);
  plant(root,r.x-r.w/2+.5,.18,r.z+r.d/2-.5,1.05);
  plant(root,r.x+r.w/2-.5,.18,r.z+r.d/2-.5,1.05);
 }else if(id==="reception"){
  rug(root,r.x,r.z+.7,9.2,5.0,0xb08d57);
  const counter=cyl(root,r.x,.62,r.z-1.0,2.45,2.55,1.08,tmat(TEX.wood,0xe2c294,.5),28);
  counter.scale.z=.6;
  const top=cyl(root,r.x,1.2,r.z-1.0,2.58,2.58,.09,0xf8f5ee,28);top.scale.z=.6;
  monitor(root,r.x-1.25,1.72,r.z-1.45,TEX.dash,.25,1.05);
  monitor(root,r.x+1.25,1.72,r.z-1.45,TEX.dash,-.25,1.05);
  person(root,r.x-1.25,r.z-2.1,Math.PI,true,0x01694f);
  person(root,r.x+1.25,r.z-2.1,Math.PI,true,0x7c3aed);
  chair(root,r.x-1.25,r.z-2.05,Math.PI,0x334155);
  chair(root,r.x+1.25,r.z-2.05,Math.PI,0x334155);
  const sign=textSprite(["MOODLI COLLECTIVES"],
   {fs:46,bg:"#01694f",border:"#d4af37",fg:"#ffffff",scale:.012});
  sign.position.set(r.x,3.25,r.z-r.d/2+.45);root.add(sign);
  whiteboard(root,r.x-4.0,1.9,r.z-r.d/2+.22,2.0,TEX.poster);
  whiteboard(root,r.x+4.0,1.9,r.z-r.d/2+.22,2.0,TEX.poster);
  sofa(root,r.x-3.7,r.z+2.0,Math.PI,0x2f5d4a,2.8);
  sofa(root,r.x+3.7,r.z+2.0,Math.PI,0x8a5a33,2.8);
  box(root,r.x,.4,r.z+2.0,1.9,.32,1.0,tmat(TEX.wood,0xffffff,.55));
  plant(root,r.x-.6,.58,r.z+2.0,.65);
  person(root,r.x+.6,r.z+.6,.5,false,0x2563eb);             // visitor
  person(root,r.x-2.4,r.z+.9,-.4,false,0xea580c);
  // turnstiles at entrance
  [-1.6,0,1.6].forEach(dx=>{
   box(root,r.x+dx,.55,r.z+r.d/2-.28,.34,1.1,.85,0x9aa5b1,.35);
   box(root,r.x+dx,.98,r.z+r.d/2-.28,.38,.07,.9,0x01694f,.4);});
  plant(root,r.x-r.w/2+.6,.18,r.z-1.2,1.3);
  plant(root,r.x+r.w/2-.6,.18,r.z-1.2,1.3);
 }
}
/* ---------- scene ---------- */
function buildScene(data){
 personIdx=0;
 scene=new THREE.Scene();
 scene.background=new THREE.Color(0xcfe0e6);
 scene.fog=new THREE.Fog(0xcfe0e6,150,260);
 scene.add(new THREE.HemisphereLight(0xffffff,0x7d9c74,.62));
 const sun=new THREE.DirectionalLight(0xfff1d8,1.9);
 sun.position.set(-34,50,26);sun.castShadow=true;
 sun.shadow.mapSize.set(2048,2048);
 Object.assign(sun.shadow.camera,{left:-42,right:42,top:42,bottom:-42,near:5,far:150});
 sun.shadow.bias=-0.0006;
 scene.add(sun);
 const fill=new THREE.DirectionalLight(0xcfe4ff,.35);
 fill.position.set(38,26,-24);scene.add(fill);
 const root=new THREE.Group();scene.add(root);
 /* ground slab like the reference: grass, pavement, roads, parking */
 box(root,0,-.75,0,51,1.5,37,0x7d6a4f,.95);
 const grass=box(root,0,.03,0,50.2,.14,36.2,tmat(TEX.grass,0xffffff,.98));
 grass.castShadow=false;
 box(root,0,.1,0,41.2,.18,25.2,tmat(TEX.tile,0xffffff,.9)); // building floor
 // pavements + roads front & left
 box(root,0,.11,14.3,50.2,.1,2.6,0xcac4b4,.95);
 box(root,-21.9,.11,0,2.6,.1,36.2,0xcac4b4,.95);
 box(root,0,.12,17.0,50.2,.1,3.2,tmat(TEX.asphalt,0xffffff,.95));
 box(root,-24.1,.12,0,1.9,.1,36.2,tmat(TEX.asphalt,0xffffff,.95));
 for(let i=-7;i<=7;i++)box(root,i*3.4,.19,17.0,1.6,.03,.2,0xffffff,.7);
 for(let i=-4;i<=4;i++)box(root,-24.1,.19,i*3.8,.2,.03,1.7,0xffffff,.7);
 // parking bays front
 for(let i=0;i<=9;i++)box(root,-15.4+i*3.4,.18,14.3,.14,.03,2.5,0xffffff,.7);
 car(root,-13.7,14.35,0,0x2b3440);car(root,-10.3,14.35,0,0xf1f5f9);
 car(root,3.6,14.35,0,0x9aa5b1);car(root,13.6,17.1,0,0x7c2d12);
 car(root,-21.9,-8.5,Math.PI/2,0x334155);
 bike(root,-18.6,13.9,.3,0x2563eb);bike(root,-17.8,13.95,.2,0xdc2626);
 bike(root,19.2,14.0,-.25,0x01694f);
 // hedges, lamps, exterior trees
 const hedge=(x,z,w,d)=>{const q=box(root,x,.42,z,w,.72,d,0x4e7d43,.98);
  for(let i=0;i<Math.max(2,w*1.4);i++)
   sph(root,x-w/2+rnd()*w,.82,z-d/2+rnd()*d,.3+rnd()*.14,0x5d8f4f,.8);};
 hedge(-19.2,12.9,4.2,.8);hedge(19.2,12.9,4.2,.8);
 hedge(-20.9,-4,.8,9);hedge(20.9,2,.8,13);hedge(8,-13.2,19,.8);hedge(-12,-13.2,14,.8);
 [[-18.5,15.4],[18.5,15.4],[-20.4,-12.4],[20.4,-12.4]].forEach(([x,z])=>{
  cyl(root,x,1.5,z,.06,.08,3.0,0x374151,10);
  sph(root,x,3.12,z,.2,0xfff3c4,.9);});
 tree(root,-20.3,10.8,1.35);tree(root,20.4,10.6,1.3);tree(root,-20.4,-11.6,1.2);
 tree(root,20.4,-11.7,1.25);tree(root,0,-14.6,1.1);
 /* courtyard */
 const cy={x:6.25,z:0,w:7.5,d:6.4};
 box(root,cy.x,.22,cy.z,cy.w,.12,cy.d,tmat(TEX.grass,0xd8ecc8,.98));
 box(root,cy.x,.3,cy.z,cy.w,.05,1.5,0xd8cfba,.95);
 box(root,cy.x,.3,cy.z,1.5,.05,cy.d,0xd8cfba,.95);
 tree(root,3.7,-2.3,1.0);tree(root,8.9,2.4,1.1);
 [[4.3,2.1],[8.3,-2.0]].forEach(([x,z])=>{
  box(root,x,.52,z,2.0,.1,.85,tmat(TEX.wood,0xffffff,.6));
  [-.55,.55].forEach(dz=>{box(root,x,.38,z+dz,1.7,.08,.3,tmat(TEX.wood,0xe8d3ae,.6));
   box(root,x-.7,.2,z+dz,.12,.4,.3,0x6f4525,.7);box(root,x+.7,.2,z+dz,.12,.4,.3,0x6f4525,.7);});
  cyl(root,x,.62,z,.09,.07,.2,0x01694f,10);});
 person(root,5.0,1.2,2.6,false,0xdb2777);
 person(root,7.6,-1.1,-1.2,false,0x0891b2);
 plant(root,3.1,.18,2.6,1.1);plant(root,9.5,.18,-2.6,1.1);
 /* departments */
 zoneMeshes=[];
 Object.keys(ZONES).forEach(id=>{
  const r=ZONES[id],zone=data.zones[id]||{seats:[]};
  const floor=box(root,r.x,.24,r.z,r.w,.12,r.d,tmat(TEX.carpet,r.floor,.97));
  floor.castShadow=false;
  const hit=new THREE.Mesh(new THREE.BoxGeometry(r.w,3.1,r.d),
   new THREE.MeshBasicMaterial({visible:false}));
  hit.position.set(r.x,1.7,r.z);hit.userData.zone=id;root.add(hit);
  zoneMeshes.push(hit);
  walls(root,r);
  furnish(id,r,root,zone.seats||[]);
  const label=textSprite([r.label],
   {fs:42,bg:"rgba(255,255,255,.94)",border:"rgba(1,105,79,.6)",fg:"#17352a",scale:.0145});
  label.position.set(r.x,4.15,r.z);root.add(label);
 });
 /* corridor people */
 person(root,-5.5,4.4,.9,false,0xf59e0b);
 person(root,10.5,4.4,-2.2,false,0x334155);
 person(root,-11,-4.4,1.8,false,0x0f766e);
 person(root,6.5,-4.4,-.7,false,0x7c3aed);
 highlightMesh=new THREE.Mesh(new THREE.BoxGeometry(1,.14,1),
  new THREE.MeshBasicMaterial({color:0x01694f,transparent:true,opacity:.3}));
 highlightMesh.position.y=.36;root.add(highlightMesh);
}
function updateCamera(){
 const sp=Math.sin(pol);
 camera.position.set(target.x+radius*sp*Math.sin(az),
  target.y+radius*Math.cos(pol),target.z+radius*sp*Math.cos(az));
 camera.lookAt(target);
}
function highlight(id){const r=ZONES[id];if(!r||!highlightMesh)return;
 highlightMesh.scale.set(r.w+.3,1,r.d+.3);
 highlightMesh.position.x=r.x;highlightMesh.position.z=r.z;}
function dispose(){
 if(raf)cancelAnimationFrame(raf);raf=null;
 if(renderer){renderer.dispose();
  if(renderer.domElement.parentNode)renderer.domElement.remove();}
 renderer=null;scene=null;zoneMeshes=[];pointers.clear();
}
function fitRadius(w){return w<420?74:w<640?63:56;}
function init(container,data,onTap){
 dispose();
 if(!window.THREE){container.innerHTML='<p class="meta" style="padding:16px">3D engine failed to load — switch to 2D mode below.</p>';return;}
 makeTextures();
 target=new THREE.Vector3(0,.2,1.2);az=HOME.az;pol=HOME.pol;
 radius=fitRadius(container.clientWidth||360);
 renderer=new THREE.WebGLRenderer({antialias:true});
 renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,2));
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
 if(THREE.ACESFilmicToneMapping)renderer.toneMapping=THREE.ACESFilmicToneMapping;
 renderer.toneMappingExposure=1.02;
 if(THREE.SRGBColorSpace)renderer.outputColorSpace=THREE.SRGBColorSpace;
 const w=container.clientWidth||360,h=container.clientHeight||470;
 renderer.setSize(w,h);container.appendChild(renderer.domElement);
 renderer.domElement.style.touchAction="none";
 camera=new THREE.PerspectiveCamera(45,w/h,.1,400);
 buildScene(data);highlight(data.selected);updateCamera();
 raycaster=new THREE.Raycaster();
 const el=renderer.domElement;
 el.addEventListener("pointerdown",e=>{try{el.setPointerCapture(e.pointerId);}catch(_){}
  pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
  downPos={x:e.clientX,y:e.clientY};moved=0;});
 el.addEventListener("pointermove",e=>{
  if(!pointers.has(e.pointerId))return;
  const prev=pointers.get(e.pointerId);
  pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(pointers.size===2){
   const p=[...pointers.values()];
   const d=Math.hypot(p[0].x-p[1].x,p[0].y-p[1].y);
   if(lastPinch)radius=Math.max(26,Math.min(110,radius*lastPinch/d));
   lastPinch=d;moved+=10;updateCamera();return;}
  const dx=e.clientX-prev.x,dy=e.clientY-prev.y;
  moved+=Math.abs(dx)+Math.abs(dy);
  az-=dx*.006;pol=Math.max(.3,Math.min(1.3,pol-dy*.005));updateCamera();});
 const up=e=>{
  pointers.delete(e.pointerId);lastPinch=0;
  if(downPos&&moved<7){
   const rect=el.getBoundingClientRect();
   raycaster.setFromCamera({x:((e.clientX-rect.left)/rect.width)*2-1,
    y:-((e.clientY-rect.top)/rect.height)*2+1},camera);
   const hit=raycaster.intersectObjects(zoneMeshes,false)[0];
   if(hit&&hit.object.userData.zone){
    highlight(hit.object.userData.zone);onTap(hit.object.userData.zone);}}
  downPos=null;};
 el.addEventListener("pointerup",up);el.addEventListener("pointercancel",up);
 el.addEventListener("wheel",e=>{e.preventDefault();
  radius=Math.max(26,Math.min(110,radius*(e.deltaY>0?1.09:.92)));updateCamera();},
  {passive:false});
 const loop=()=>{raf=requestAnimationFrame(loop);renderer.render(scene,camera);};
 loop();
 window.__moodli3dReady=true;window.__moodliScene=scene;
}
window.MoodliOffice3D={init,highlight,dispose,
 resetView(){az=HOME.az;pol=HOME.pol;
  radius=fitRadius(renderer?renderer.domElement.clientWidth:360);
  if(camera)updateCamera();}};
})();
