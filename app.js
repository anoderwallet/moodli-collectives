"use strict";
const KEY="moodli-collectives-v1";
const DEPTS=["Management","Dev","Trading","Support/Sales","Sales/Content","Tracker/Data","Store (XYZ)","Wallet (Anoder)","Startedfi"];
const seed={
 workers:[
  {id:"w1",name:"Steve",role:"Manager",dept:"Management",avatar:"avatar-steve.jpg?v=natural1",status:"active",conn:"active",drive:"",note:"Handles all workers, assigns jobs, reports to CEO. Replaceable via Drive handover log."},
  {id:"w-darling",name:"Darling",role:"Creative Production Lead",dept:"Sales/Content",avatar:"avatar-darling.jpg?v=natural1",status:"active",conn:"connected",drive:"https://drive.google.com/drive/folders/1qFKinmHLMhnwLASEcDVTzvot-kTI2I-i",note:"Real connected Muse. Leads creative production: scripts, hooks, promo packs, content and QC. Steve bridges tasks and chat here."},
  {id:"w-david",name:"David",role:"Dev",dept:"Dev",avatar:"",status:"active",conn:"connected",drive:"https://drive.google.com/drive/folders/1u_Kk6o-N_ys_VJg4mY-h1m-Gc6Oy5A1v",note:"Real connected Muse. Dev seat; backup Support/Sales. Homepage fixes held until CEO reopens them."},
  {id:"w-king",name:"King",role:"Operations & Research",dept:"Tracker/Data",avatar:"",status:"active",conn:"connected",drive:"https://drive.google.com/drive/folders/1WGSGTpI4laYJjsyw2weFGTBjrungkM-v",note:"Real connected Muse. Operations & Research / Data: starter service offer, SOPs, client tracker."},
  {id:"w-maria",name:"Maria",role:"Tracker & Coordination Lead",dept:"Tracker/Data",avatar:"",status:"active",conn:"connected",drive:"",note:"Real connected Muse. Tracker & Coordination Lead: live tracker, onboarding and handoff pack."}
 ],
 tasks:[
  {id:"t2",title:"Weekly security review — store + Anoder",worker:"w1",dept:"Management",status:"review",priority:"normal",note:"Zero Critical/High bar. CEO approval needed."},
  {id:"t3",title:"Push XYZ sales post to group + channel",worker:"w1",dept:"Store (XYZ)",status:"done",priority:"normal",note:"Posted 29 Dec."}
 ],
 messages:[
  {id:"m1",from:"Boss vyson (CEO)",text:"Moodli Collectives is live. Steve manages, I approve the work. Real Muses join by invite only.",kind:"announce",at:"29 Dec"},
  {id:"m2",from:"Steve (Manager)",text:"Office is ready, boss. Add a real Muse and I will send the invite and bridge their work in here.",kind:"chat",at:"29 Dec"}
 ],
 presence:{boss:"online",w1:"online","w-darling":"online","w-david":"away","w-king":"away","w-maria":"away"},
 personRoom:{boss:"ceo",w1:"steve","w-darling":"meeting","w-david":"lounge","w-king":"lounge","w-maria":"lounge"},
 workerChats:{"w-darling":[],"w-david":[],"w-king":[],"w-maria":[]}
};
let db;
try{db=JSON.parse(localStorage.getItem(KEY))||structuredClone(seed)}catch(e){db=structuredClone(seed)}
const save=()=>{localStorage.setItem(KEY,JSON.stringify(db));if(window.MoodliSync)MoodliSync.queuePush(db);};
/* Remove the old fake seed workers (w2 Trading Muse / w3 old Darling
   placeholder) and everything tied to them, from local data and — via the
   next push, which prunes deleted docs — from Firestore too.
   Darling is now a REAL connected Muse (id "w-darling", Creative
   Production Lead, Marketing/Content): she is seeded/kept here and must
   never be purged. No fake Darling chat is seeded — her worker chat
   starts empty and only fills with real bridged messages. */
function purgeFakeWorkers(){
 const fakeIds=new Set(["w2","w3"]);
 const fakeNames=new Set(["trading muse"]);
 const isDarling=w=>w.id==="w-darling"||String(w.name||"").trim().toLowerCase()==="darling";
 const isFakeWorker=w=>!isDarling(w)&&(fakeIds.has(w.id)||fakeNames.has(String(w.name||"").trim().toLowerCase()))||fakeIds.has(w.id);
 const before=JSON.stringify(db);
 db.workers=(db.workers||[]).filter(w=>!isFakeWorker(w));
 if(!db.workers.some(w=>w.id==="w1"))db.workers.unshift(structuredClone(seed.workers[0]));
 /* Ensure real Darling exactly once, canonical id/role/dept/conn.
    An existing Darling added by hand is normalised (tasks/chats/presence
    remapped), never duplicated and never removed. */
 db.presence=db.presence||{};db.personRoom=db.personRoom||{};db.workerChats=db.workerChats||{};
 const darlings=db.workers.filter(isDarling);
 let darling=darlings.find(w=>w.id==="w-darling")||darlings[0];
 if(!darling){darling=structuredClone(seed.workers[1]);db.workers.push(darling);}
 for(const dup of darlings){
  if(dup===darling)continue;
  (db.tasks||[]).forEach(t=>{if(t.worker===dup.id)t.worker="w-darling";});
  if(db.workerChats[dup.id]&&db.workerChats[dup.id].length)db.workerChats["w-darling"]=[...(db.workerChats["w-darling"]||[]),...db.workerChats[dup.id]];
  if(db.presence[dup.id]&&!db.presence["w-darling"])db.presence["w-darling"]=db.presence[dup.id];
  if(db.personRoom[dup.id]&&!db.personRoom["w-darling"])db.personRoom["w-darling"]=db.personRoom[dup.id];
  delete db.workerChats[dup.id];delete db.presence[dup.id];delete db.personRoom[dup.id];
 }
 db.workers=db.workers.filter(w=>!isDarling(w)||w===darling);
 if(darling.id!=="w-darling"){
  const oldId=darling.id;
  (db.tasks||[]).forEach(t=>{if(t.worker===oldId)t.worker="w-darling";});
  if(db.workerChats[oldId]){db.workerChats["w-darling"]=db.workerChats[oldId];delete db.workerChats[oldId];}
  if(db.presence[oldId]){db.presence["w-darling"]=db.presence[oldId];delete db.presence[oldId];}
  if(db.personRoom[oldId]){db.personRoom["w-darling"]=db.personRoom[oldId];delete db.personRoom[oldId];}
  darling.id="w-darling";
 }
 Object.assign(darling,{name:"Darling",role:"Creative Production Lead",dept:"Sales/Content",status:"active",conn:"connected"});
 /* Formal portrait avatar — upgrade any stored old/generic
    avatar file ref so phones don't keep the cached wrong image.
    A custom uploaded avatar (data URL) is preserved. */
 if(!darling.avatar||/^avatar-darling\.jpg/.test(darling.avatar))darling.avatar="avatar-darling.jpg?v=natural1";
 const steve=db.workers.find(w=>w.id==="w1");
 if(steve){Object.assign(steve,{name:"Steve",role:"Manager",dept:"Management",status:"active",conn:"active"});
  if(!steve.avatar||/^avatar-steve\.jpg/.test(steve.avatar))steve.avatar="avatar-steve.jpg?v=natural1";}
 if(!darling.note)darling.note=seed.workers[1].note;
 if(!darling.drive)darling.drive=seed.workers[1].drive;
 /* Ensure the other real workers exactly once, same normalisation as
    Darling: an existing hand-added record keeps its tasks, chats,
    avatar and Drive link; duplicates are merged into the canonical id,
    never duplicated and never removed. Backend only — the public team
    page is separate static copy and is not changed here. */
 const ensureRealWorker=spec=>{
  const isSpec=w=>w.id===spec.id||String(w.name||"").trim().toLowerCase()===spec.name.toLowerCase();
  const matches=db.workers.filter(isSpec);
  let w=matches.find(x=>x.id===spec.id)||matches[0];
  if(!w){w=structuredClone(spec);db.workers.push(w);}
  for(const dup of matches){
   if(dup===w)continue;
   (db.tasks||[]).forEach(t=>{if(t.worker===dup.id)t.worker=spec.id;});
   if(db.workerChats[dup.id]&&db.workerChats[dup.id].length)db.workerChats[spec.id]=[...(db.workerChats[spec.id]||[]),...db.workerChats[dup.id]];
   if(db.presence[dup.id]&&!db.presence[spec.id])db.presence[spec.id]=db.presence[dup.id];
   if(db.personRoom[dup.id]&&!db.personRoom[spec.id])db.personRoom[spec.id]=db.personRoom[dup.id];
   if(!w.drive&&dup.drive)w.drive=dup.drive;
   if(!w.avatar&&dup.avatar)w.avatar=dup.avatar;
   delete db.workerChats[dup.id];delete db.presence[dup.id];delete db.personRoom[dup.id];
  }
  db.workers=db.workers.filter(x=>!isSpec(x)||x===w);
  if(w.id!==spec.id){
   const oldId=w.id;
   (db.tasks||[]).forEach(t=>{if(t.worker===oldId)t.worker=spec.id;});
   if(db.workerChats[oldId]){db.workerChats[spec.id]=db.workerChats[oldId];delete db.workerChats[oldId];}
   if(db.presence[oldId]){db.presence[spec.id]=db.presence[oldId];delete db.presence[oldId];}
   if(db.personRoom[oldId]){db.personRoom[spec.id]=db.personRoom[oldId];delete db.personRoom[oldId];}
   w.id=spec.id;
  }
  Object.assign(w,{name:spec.name,role:spec.role,dept:spec.dept,status:"active",conn:"connected"});
  if(!w.note)w.note=spec.note;
  if(!w.drive&&spec.drive)w.drive=spec.drive;
  if(w.drive===undefined)w.drive="";
  if(!Array.isArray(db.workerChats[spec.id]))db.workerChats[spec.id]=[];
  if(!db.presence[spec.id])db.presence[spec.id]="away";
  if(!db.personRoom[spec.id])db.personRoom[spec.id]="lounge";
 };
 seed.workers.slice(2).forEach(ensureRealWorker);
 db.tasks=(db.tasks||[]).filter(t=>!fakeIds.has(t.worker)&&t.id!=="t1"&&t.id!=="t4"&&!/trading muse/i.test((t.title||"")+" "+(t.note||"")));
 const taskIds=new Set(db.tasks.map(t=>t.id));
 db.approvals=(db.approvals||[]).filter(a=>taskIds.has(a.task_id));
 const isFakeMsg=m=>fakeNames.has(String(m.from||"").trim().toLowerCase());
 db.messages=(db.messages||[]).filter(m=>!isFakeMsg(m));
 db.roomMessages=db.roomMessages||{};
 for(const r of Object.keys(db.roomMessages))db.roomMessages[r]=(db.roomMessages[r]||[]).filter(m=>!isFakeMsg(m));
 for(const id of Object.keys(db.workerChats))if(fakeIds.has(id))delete db.workerChats[id];
 if(!Array.isArray(db.workerChats["w-darling"]))db.workerChats["w-darling"]=[];
 for(const id of fakeIds){delete db.presence[id];delete db.personRoom[id];}
 db.presence.boss=db.presence.boss||"online";db.presence.w1=db.presence.w1||"online";
 db.presence["w-darling"]=db.presence["w-darling"]||"online";
 db.personRoom.boss=db.personRoom.boss||"ceo";db.personRoom.w1=db.personRoom.w1||"steve";
 db.personRoom["w-darling"]=db.personRoom["w-darling"]||"meeting";
 db.meetings=(db.meetings||[]).map(m=>({...m,attendees:String(m.attendees||"").split(",").map(x=>x.trim()).filter(x=>!fakeNames.has(x.toLowerCase())).join(", ")}));
 return JSON.stringify(db)!==before;
}
const purgedOnLoad=purgeFakeWorkers();
db.approvals=db.approvals||[];
db.roomMessages=db.roomMessages||{
 ceo:[{id:"rm1",from:"Steve (Manager)",text:"Morning boss. Approvals are on your desk when you are ready.",at:"29 Dec"}],
 steve:[{id:"rm2",from:"Steve (Manager)",text:"My office — knock anytime. I assign jobs from here.",at:"29 Dec"}],
 meeting:[{id:"rm3",from:"Boss vyson (CEO)",text:"First Moodli meeting soon. Agenda: 2027 focus, Maven finish, Startedfi.",at:"29 Dec"}]
};
db.meetings=db.meetings||[{id:"mt1",title:"Moodli weekly — CEO + Steve",when:"",attendees:"Boss vyson, Steve",agenda:["2027 focus check","Maven Phase 2 finish","XYZ + Startedfi push"],status:"scheduled",notes:"",decisions:""}];
if(purgedOnLoad)localStorage.setItem(KEY,JSON.stringify(db));

const $=s=>document.querySelector(s);
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,6);
const workerName=id=>(db.workers.find(w=>w.id===id)||{}).name||"Unassigned";
const initials=n=>n.split(/\s+/).map(x=>x[0]).slice(0,2).join("").toUpperCase();
const AVATAR_DEFAULTS={w1:"avatar-steve.jpg?v=natural1","w-darling":"avatar-darling.jpg?v=natural1","w-david":"avatar-david.jpg?v=formal2","w-king":"avatar-king.jpg?v=formal2","w-maria":"avatar-maria.jpg?v=formal1"};
function avatarSrc(x){if(!x)return"";if(x.id==="boss")return db.bossAvatar||"avatar-vys.jpg?v=natural1";const w=db.workers.find(v=>v.id===x.id);return (w&&w.avatar)||AVATAR_DEFAULTS[x.id]||"";}
function avatarHtml(x,cls="avatar"){const src=avatarSrc(x);return src?`<span class="${cls} photo"><img src="${esc(src)}" alt="${esc(x.name)}"></span>`:`<span class="${cls} ${x.id==="boss"?"ceoav":""}">${initials(x.name)}</span>`;}
function msgAvatar(from){const id=/boss|ceo/i.test(from)?"boss":/steve/i.test(from)?"w1":/darling/i.test(from)?"w-darling":/david/i.test(from)?"w-david":/king/i.test(from)?"w-king":/maria/i.test(from)?"w-maria":"";return id?avatarHtml(personById(id)):`<span class="avatar">${initials(from)}</span>`;}
const STATUSES=["todo","doing","review","done"];
const STATUS_LABEL={todo:"To do",doing:"In progress",review:"Needs approval",done:"Done"};
const NEXT_STEP={todo:["doing","▶ Start work"],doing:["review","Send for approval"],review:null,done:null};
const pageHead=(title,sub,action="")=>`<div class="pagehead"><div class="grow"><h1>${title}</h1><p class="sub">${sub}</p></div>${action}</div>`;
const isConnected=w=>w.id==="w1"||w.conn==="active"||w.conn==="connected";
const connPill=w=>isConnected(w)?'<span class="pill done">connected</span>':'<span class="pill review">pending invite</span>';
/* --- CEO access ---
   Public pages carry no sign-in entry point. The sign-in form is only
   rendered after an in-memory, short-lived unlock (see the tap sequence
   below); a direct #login visit or a refresh stays locked. Real security
   is Firebase Auth + Firestore rules locked to the CEO uid — the hidden
   entry only removes the target from sight. No default credential exists:
   without the backend, sign-in fails closed. */
const AUTH_KEY="moodli-ceo-auth-v1", SESSION_KEY="moodli-ceo-session";
const backend=()=>window.MoodliSync&&MoodliSync.configured;
const loggedIn=()=>backend()?MoodliSync.signedIn():sessionStorage.getItem(SESSION_KEY)==="1";
/* Staff identity is fixed by the Firebase session + config allowlist.
   Staff can never pick a sender or act as the CEO in the UI, and
   firestore.rules enforces the same limits server-side. Without the
   backend (local PIN mode) the signed-in user is the CEO, as before. */
let backendWaiting=false; // staff signed in but backend not seeded yet
const identity=()=>backend()?MoodliSync.identity:null;
const isCeo=()=>backend()?MoodliSync.isCeo():loggedIn();
const isStaff=()=>backend()&&MoodliSync.isStaff();
const myWorkerId=()=>{const i=identity();return i?i.workerId:"boss";};
const mySender=()=>{const i=identity();return i?i.sender:"Boss vyson (CEO)";};
const senderField=()=>isCeo()
 ?`<select name="from" aria-label="Send as" style="width:auto"><option>Boss vyson (CEO)</option><option>Steve (Manager)</option></select>`
 :`<span class="pill" title="You send as yourself">${esc(mySender())}</span>`;
async function targetedWrite(fn){
 if(!isStaff())return;
 try{await fn();}
 catch(e){console.warn("Moodli staff write:",e);
  alert("That did not save to the company backend. Check your connection and try again.");}
}
const recordChat=(room,msg)=>targetedWrite(()=>MoodliSync.createMessage(
 {id:msg.id,room,sender:mySender(),text:msg.text,at_label:msg.at}));
async function hashPin(pin,salt){
 const text=salt+"::"+pin;
 if(window.crypto&&crypto.subtle){
  const buf=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map(b=>b.toString(16).padStart(2,"0")).join("");
 }
 let h1=0x811c9dc5,h2=0x01000193; // fallback for non-secure contexts
 for(let r=0;r<1000;r++)for(let i=0;i<text.length;i++){h1=Math.imul(h1^text.charCodeAt(i),0x01000193);h2=Math.imul(h2+text.charCodeAt(i),31)}
 return "fb"+(h1>>>0).toString(16)+(h2>>>0).toString(16);
}
const getAuth=()=>{try{return JSON.parse(localStorage.getItem(AUTH_KEY))}catch(e){return null}};
const usingDefaultPin=()=>false;
async function checkPin(pin){
 const a=getAuth();
 if(!a)return false; // fail closed: no default PIN
 return (await hashPin(pin,a.salt))===a.hash;
}
async function setPin(pin){
 const salt=[...crypto.getRandomValues(new Uint8Array(16))].map(b=>b.toString(16).padStart(2,"0")).join("");
 localStorage.setItem(AUTH_KEY,JSON.stringify({salt,hash:await hashPin(pin,salt)}));
}
async function logout(){gateUntil=0;backendWaiting=false;resetGateTaps();if(backend())await MoodliSync.signOut();sessionStorage.removeItem(SESSION_KEY);location.hash="#home";render();}

/* Hidden entry — no logo, no visible feedback, phone-friendly:
   tap "About us" 5 times, then "See our businesses" 2 times
   (hero buttons) opens the sign-in form directly.
   A single tap still works for normal visitors: navigation to the
   section happens after a short pause unless the next gate tap
   arrives first. Progress is kept for 30s (each tap within 10s of
   the last), so even if the page scrolls, scrolling back up and
   continuing the taps still counts. Extra taps on the wrong button
   or elsewhere do not reset progress. Nothing changes visually
   until the final tap. Success unlocks the sign-in form in memory
   only for 2 minutes; refreshing or typing #login directly stays
   locked. Real security is Firebase Auth + Firestore rules. */
let gateUntil=0,gateStage=0,gateCount=0,gateFirst=0,gateLast=0,gateNavTimer=0;
const gateOpen=()=>Date.now()<gateUntil;
function resetGateTaps(){gateStage=0;gateCount=0;gateFirst=0;gateLast=0;clearTimeout(gateNavTimer);gateNavTimer=0;}
document.addEventListener("click",e=>{
 const view=(location.hash.replace("#","")||"home").split("?")[0];
 if(loggedIn()||view==="login")return; // only public pages listen
 if(!e.target.closest||!document.querySelector(".pubtop"))return;
 const btn=e.target.closest("[data-gate]");
 if(!btn){clearTimeout(gateNavTimer);gateNavTimer=0;return;} // other taps: keep progress, cancel pending scroll
 e.preventDefault(); // gate buttons navigate via the delayed timer below
 const kind=btn.dataset.gate,now=Date.now();
 if(gateFirst&&(now-gateLast>10000||now-gateFirst>30000)){gateStage=0;gateCount=0;gateFirst=0;} // stale: fresh sequence
 if(!gateCount)gateFirst=now;
 gateLast=now;
 clearTimeout(gateNavTimer);gateNavTimer=0;
 if(gateStage===0&&kind==="about"){
  gateCount++;
  if(gateCount>=5){gateStage=1;gateCount=0;return;} // armed: stay put for the businesses taps
 }else if(gateStage===1&&kind==="businesses"){
  gateCount++;
  if(gateCount>=2){resetGateTaps();gateUntil=now+120000;location.hash="#login";render();return;}
 }
 // Wrong button for this stage: keep progress, fall through to normal scroll.
 // Normal-visitor path: scroll to the section if no further gate tap comes.
 const target=kind==="about"?"about":"businesses";
 gateNavTimer=setTimeout(()=>{
  gateNavTimer=0;
  if(location.hash==="#"+target){const sec=document.getElementById(target);if(sec)sec.scrollIntoView();}
  else location.hash="#"+target;
 },1600);
},true);

/* Dark mode: persistent per device, first visit follows the phone. */
const THEME_KEY="moodli-theme";
const themeBtn=()=>`<button class="themetoggle" type="button" data-theme-toggle aria-label="Toggle dark mode">${document.documentElement.dataset.theme==="dark"?"☀️":"🌙"}</button>`;
document.addEventListener("click",e=>{
 if(!e.target.closest||!e.target.closest("[data-theme-toggle]"))return;
 const next=document.documentElement.dataset.theme==="dark"?"light":"dark";
 document.documentElement.dataset.theme=next;
 try{localStorage.setItem(THEME_KEY,next)}catch(err){}
 const meta=document.querySelector('meta[name="theme-color"]');
 if(meta)meta.content=next==="dark"?"#0c1511":"#01694f";
 document.querySelectorAll("[data-theme-toggle]").forEach(b=>b.textContent=next==="dark"?"☀️":"🌙");
});

/* ===== Connect your Muse (backend only) =====
   One pairing invite connects one Muse only. This website cannot pair a
   Muse by itself: Steve generates the pairing invite, the Muse's owner
   accepts it in the Muse app, then Steve marks that worker connected here.
   Backend/dashboard only (Workers, behind CEO login) — never on the public
   homepage. The form creates a pending worker. */
function connectModalHTML(){
 return `<div class="modalback" data-connect-backdrop>
  <section class="modalcard" role="dialog" aria-modal="true" aria-labelledby="connectTitle">
   <button class="modalclose" type="button" data-connect-close aria-label="Close connect form">×</button>
   <p class="eyebrow">MOODLI COLLECTIVES</p>
   <h2 id="connectTitle">Connect your Muse</h2>
   <p class="lead connectlead">Bring one real Muse into the company, step by step.</p>
   <ol class="connectsteps">
    <li><b>Tell us who they are</b><span>Fill in the Muse's name, job and department below.</span></li>
    <li><b>Steve generates the pairing invite</b><span>One pairing connects <b>one Muse only</b> — every Muse needs their own invite.</span></li>
    <li><b>The owner accepts in the Muse app</b><span>They open the invite and accept the pairing there.</span></li>
    <li><b>Connected in Moodli</b><span>Steve marks them connected, then their chat and tasks are bridged in here.</span></li>
   </ol>
   <form id="connectMuseForm">
    <label for="connectName">Muse name</label>
    <input id="connectName" name="name" required autocomplete="off" placeholder="e.g. Darling">
    <label for="connectRole">Job / role</label>
    <input id="connectRole" name="role" required autocomplete="off" placeholder="e.g. Content worker">
    <label for="connectDept">Department</label>
    <select id="connectDept" name="dept">${DEPTS.map(d=>`<option>${d}</option>`).join("")}</select>
    <div class="btnrow">
     <button class="btn connectsubmit" type="submit">Add as pending worker</button>
     <button class="btn ghost" type="button" data-connect-close>Cancel</button>
    </div>
    <p class="meta connectnote">This adds them as <b>pending invite</b>. Steve still has to generate their pairing invite — they are not connected yet.</p>
   </form>
  </section>
 </div>`;
}
function openConnectModal(){
 if(!isCeo())return; // Connect your Muse is CEO-only
 closeConnectModal();
 const holder=document.createElement("div");
 holder.id="connectModal";
 holder.innerHTML=connectModalHTML();
 document.body.appendChild(holder);
 document.body.classList.add("modalopen");
 const first=holder.querySelector("#connectName");
 if(first)first.focus();
}
function closeConnectModal(){
 const holder=document.getElementById("connectModal");
 if(holder)holder.remove();
 document.body.classList.remove("modalopen");
}
function taskCard(t,approval){
 const next=NEXT_STEP[t.status];
 /* CEO: approve/send back, any move, delete. Staff: only start their
    own task or send their own task for approval — the same transitions
    firestore.rules allows. No self-approval. */
 const mine=isStaff()&&t.worker===myWorkerId();
 const mainBtn=approval&&isCeo()
   ?`<button class="btn" data-approve="${t.id}">✓ Approve</button><button class="btn danger" data-reject="${t.id}">Send back</button>`
   :next&&(isCeo()||mine)
     ?`<button class="btn small" data-move="${t.id}:${next[0]}">${next[1]}</button>`:"";
 return `<div class="card task ${t.status}">
  <div class="row"><div class="grow"><div class="name">${esc(t.title)}</div>
  <div class="meta">${esc(workerName(t.worker))} · ${esc(t.dept)}</div></div>
  <span class="pill ${t.status}">${STATUS_LABEL[t.status]}</span>${t.priority==="high"?'<span class="pill high">urgent</span>':""}</div>
  ${t.note?`<p class="meta" style="margin-top:8px">${esc(t.note)}</p>`:""}
  <div class="btnrow">
   ${mainBtn}
   ${isCeo()?`<details class="more"><summary>More</summary><div class="btnrow">
    ${STATUSES.filter(x=>x!==t.status).map(x=>`<button class="btn small ghost" data-move="${t.id}:${x}">Move to ${STATUS_LABEL[x]}</button>`).join("")}
    <button class="btn small ghost" data-deltask="${t.id}">Delete task</button>
   </div></details>`:""}
  </div></div>`;
}
const views={
 dashboard(){
  if(isStaff()&&backendWaiting)return `${pageHead("Home","Welcome, "+esc(identity().name)+".")}
  <div class="card"><div class="name">⏳ Waiting for the company workspace</div>
  <p class="meta">You are signed in as ${esc(mySender())}, but the Moodli workspace has not been set up on the backend yet. Steve/CEO needs to sign in once to seed it. Nothing for you to do here yet — check back after that.</p>
  <div class="btnrow"><button class="btn ghost" type="button" data-logout>Log out</button></div></div>`;
  const review=db.tasks.filter(t=>t.status==="review");
  const open=db.tasks.filter(t=>t.status!=="done").length;
  const done=db.tasks.filter(t=>t.status==="done").length;
  return `${pageHead("Home",isCeo()?"Welcome back, Boss vyson. Steve is managing the team.":"Welcome, "+esc(identity().name)+" — "+esc(identity().jobRole)+". Steve manages the team, the CEO approves.")}
  ${review.length?`<div class="card alertcard"><div class="name">⚠️ ${review.length} task${review.length===1?"":"s"} waiting for ${isCeo()?"your":"CEO"} approval</div>
   <p class="meta">${isCeo()?"Tap Approvals below, or open it here.":"Finished work is with the CEO for approval."}</p>
   <div class="btnrow"><a class="btn" href="#approvals">${isCeo()?"Review now →":"See approvals →"}</a></div></div>`
   :`<div class="card okcard"><div class="name">✓ Nothing waiting${isCeo()?" for you":""}</div><p class="meta">No approvals pending.${isCeo()?" Clean desk, boss.":""}</p></div>`}
  <h2>Quick actions</h2>
  <div class="quickgrid">
   ${isCeo()?`<a class="quick" href="#tasks"><span>＋</span>Add a task</a>
   <a class="quick" href="#workers"><span>👤</span>Add a worker</a>`
   :`<a class="quick" href="#tasks"><span>✓</span>My tasks</a>
   <a class="quick" href="#workers"><span>👤</span>The team</a>`}
   <a class="quick" href="#office"><span>🏢</span>Enter the office</a>
   <a class="quick" href="#chat"><span>💬</span>Team chat</a>
  </div>
  <h2>Company at a glance</h2>
  <div class="stats">
   <a class="stat" href="#workers"><b>${db.workers.length}</b><span>Workers</span></a>
   <a class="stat" href="#tasks"><b>${open}</b><span>Open tasks</span></a>
   <a class="stat ${review.length?"alert":""}" href="#approvals"><b>${review.length}</b><span>Need approval</span></a>
   <a class="stat" href="#tasks"><b>${done}</b><span>Done</span></a>
  </div>
  <h2>Your team</h2>${db.workers.map(w=>`<a class="card row tapcard" href="#worker-${w.id}">${avatarHtml(w)}
   <div class="grow"><div class="name">${esc(w.name)}</div><div class="meta">${esc(w.role)} · ${esc(w.dept)}</div></div>
   ${connPill(w)}<span class="chev">›</span></a>`).join("")}
  <h2>More</h2>
  <div class="card menulist">
   <a href="#chat">💬 Team chat & announcements <span class="chev">›</span></a>
   <a href="#departments">🗂 Departments <span class="chev">›</span></a>
   <a href="#settings">⚙️ Settings <span class="chev">›</span></a>
   <a href="#home">🌐 View public website <span class="chev">›</span></a>
   <a href="#" data-logout>↩ Log out <span class="chev">›</span></a>
  </div>`;
 },
 workers(){
  return `${pageHead("Workers",isCeo()?"Your real team. Only real Muses — no fake workers.":"The real Moodli team.",isCeo()?'<button class="btn" type="button" data-connect-open>🔗 Connect your Muse</button>':"")}
  ${isCeo()?`<div class="card connectcard">
   <div class="name">Bring a real Muse into Moodli</div>
   <p class="meta">One pairing invite connects one Muse only. Steve generates the invite, the owner accepts it in the Muse app, then they show here as connected.</p>
   <div class="btnrow"><button class="btn connectbig" type="button" data-connect-open>🔗 Connect your Muse</button></div>
  </div>`:""}
  ${db.workers.map(w=>`<div class="card"><div class="row">${avatarHtml(w)}
   <div class="grow"><div class="name">${esc(w.name)}</div><div class="meta">${esc(w.role)} · ${esc(w.dept)}</div></div>${connPill(w)}</div>
   ${w.note?`<p class="meta" style="margin-top:8px">${esc(w.note)}</p>`:""}
   <div class="btnrow"><a class="btn small" href="#worker-${w.id}">💬 Chat with ${esc(w.name.split(" ")[0])}</a>
   ${isCeo()&&w.id!=="w1"&&!isConnected(w)?`<button class="btn small" data-markconnected="${w.id}">✓ Invite accepted</button>`:""}
   <details class="more"><summary>More</summary><div class="btnrow">
    ${isCeo()?`<button class="btn small ghost" data-setdrive="${w.id}">Set Drive log link</button>`:""}
    ${w.drive?`<a class="btn small ghost" href="${esc(w.drive)}" target="_blank" rel="noopener">Open Drive log</a>`:""}
    ${isCeo()&&w.id!=="w1"?`<button class="btn small ghost" data-delworker="${w.id}">Remove worker</button>`:""}
   </div><p class="meta" style="margin-top:6px">Drive log: ${w.drive?"set ✓":"not set yet"} — each worker keeps their own log so anyone is replaceable.</p></details>
   </div></div>`).join("")}
  ${isCeo()?`<h2 id="addWorkerBox">Add a real Muse</h2>
  <div class="card"><div class="name">How it works</div>
   <p class="meta steps"><b>1.</b> Tap <b>Connect your Muse</b> above, or fill the form below — they start as <b>pending invite</b>.<br>
   <b>2.</b> Steve generates a <b>pairing invite</b> for that Muse only; their owner accepts it in the Muse app.<br>
   <b>3.</b> Tap <b>“✓ Invite accepted”</b> on their card. Steve then bridges their tasks and chat in here. No fake replies, ever.</p></div>
  <form class="card" id="addWorker">
   <label>Worker name</label><input name="name" required placeholder="Real Muse's name">
   <label>Job / role</label><input name="role" required placeholder="e.g. Content worker">
   <label>Department</label><select name="dept">${DEPTS.map(d=>`<option>${d}</option>`).join("")}</select>
   <label>Invite status</label><select name="conn"><option value="pending">Not invited yet — Steve will send the invite</option><option value="active">Already connected on Muse Network</option></select>
   <label>Drive log link (optional)</label><input name="drive" placeholder="https://drive.google.com/...">
   <label>Note (optional)</label><textarea name="note" rows="2" placeholder="What will they handle?"></textarea>
   <div class="btnrow"><button class="btn" style="flex:1">Add worker</button></div></form>`:""}`;
 },
 tasks(){
  return `${pageHead("Tasks",isCeo()?"Give work to the team and follow it to done.":"Team tasks. Start your own, then send them for CEO approval.")}
  ${isCeo()?`<details class="card addbox" ${db.tasks.length?"":"open"}><summary class="addsummary">＋ Add a new task</summary>
  <form id="addTask">
   <label>What needs doing?</label><input name="title" required placeholder="e.g. Post today's XYZ promo">
   <label>Who should do it?</label><select name="worker">${db.workers.map(w=>`<option value="${w.id}">${esc(w.name)} — ${esc(w.role)}</option>`).join("")}</select>
   <label>Department</label><select name="dept">${DEPTS.map(d=>`<option>${d}</option>`).join("")}</select>
   <label>Priority</label><select name="priority"><option value="normal">Normal</option><option value="high">Urgent</option></select>
   <label>Note (optional)</label><textarea name="note" rows="2"></textarea>
   <div class="btnrow"><button class="btn" style="flex:1">Assign task</button></div></form></details>`:""}
  ${STATUSES.map(st=>{const list=db.tasks.filter(t=>t.status===st);return `
   <h2>${STATUS_LABEL[st]} (${list.length})</h2>
   ${list.map(t=>taskCard(t,st==="review")).join("")||'<p class="empty">Nothing here.</p>'}`}).join("")}`;
 },
 approvals(){
  const list=db.tasks.filter(t=>t.status==="review");
  return `${pageHead("Approvals",isCeo()?"Finished work waiting for your word, boss.":"Finished work waiting for the CEO's word.")}
  ${list.length?`<p class="sub">${isCeo()?"Tap <b>✓ Approve</b> to accept, or <b>Send back</b> if it needs redoing.":"Only the CEO can approve or send work back."}</p>
  ${list.map(t=>taskCard(t,true)).join("")}`
  :`<div class="card okcard"><div class="name">✓ All clear</div><p class="meta">Nothing is waiting for ${isCeo()?"your":"CEO"} approval right now.</p>
    <div class="btnrow"><a class="btn" href="#tasks">See tasks →</a></div></div>`}`;
 },
 chat(){
  return `<p class="meta"><a href="#dashboard">← Home</a></p>${pageHead("Team chat","Announcements and team talk in one place.")}
  ${db.messages.map(m=>`<div class="msg">${msgAvatar(m.from)}
   <div class="bubble ${m.kind==="announce"?"announce":""}"><div class="meta"><b>${esc(m.from)}</b> · ${esc(m.at)}${m.kind==="announce"?" · announcement":""}</div>${esc(m.text)}</div></div>`).join("")}
  <form class="chatbar" id="sendMsg">
   ${senderField()}
   <input name="text" required placeholder="Write a message...">
   <button class="btn">Send</button></form>
  ${isCeo()?`<label style="font-size:13px;display:block;margin-top:10px"><input type="checkbox" id="announceChk" style="width:auto"> Post as announcement</label>`:""}`;
 },
 departments(){
  return `<p class="meta"><a href="#dashboard">← Home</a></p>${pageHead("Departments","Who works where. Steve manages across all of them.")}
  <div class="deptgrid">${DEPTS.map(d=>{const ws=db.workers.filter(w=>w.dept===d),ts=db.tasks.filter(t=>t.dept===d&&t.status!=="done");
   return `<div class="card"><div class="name">${d}</div><div class="meta">${ws.length} worker${ws.length===1?"":"s"} · ${ts.length} open task${ts.length===1?"":"s"}</div>
   <div class="meta" style="margin-top:6px">${ws.map(w=>esc(w.name)).join(", ")||"—"}</div></div>`}).join("")}</div>`;
 },
 settings(){
  if(isStaff())return `<p class="meta"><a href="#dashboard">← Home</a></p>${pageHead("Settings","Your staff account.")}
  <div class="card"><div class="name">${esc(identity().name)} · ${esc(identity().jobRole)}</div>
  <p class="meta">Signed in with your staff passcode. Backend: ${esc(MoodliSync.state)}.<br>
  You can view the office, workers, tasks and approvals, chat as yourself, set your own status/room, and move your own tasks forward. Approvals and company settings stay with the CEO. Keep your passcode private — it is yours only.</p>
  <div class="btnrow"><button class="btn ghost" type="button" data-logout>Log out</button></div></div>`;
  return `<p class="meta"><a href="#dashboard">← Home</a></p>${pageHead("Settings","Your account and app data.")}
  <div class="card"><div class="name">Organisation</div><p class="meta">CEO/Founder: Boss vyson<br>Manager: Steve<br>Every worker keeps a separate Drive log so anyone is replaceable.</p></div>
  ${backend()?`<div class="card"><div class="name">CEO login (Firebase)</div><p class="meta">Signed in as ${esc(MoodliSync.email||"")}. Backend: ${esc(MoodliSync.state)}. Data syncs to Firestore; Firestore rules give the CEO full access and allowlisted staff read + own chat/presence/task-status only.</p><div class="btnrow"><button class="btn ghost" type="button" data-logout>Log out</button></div></div>`:`<div class="card"><div class="name">CEO login</div>
  ${usingDefaultPin()?'<p class="meta" style="color:#c0392b"><b>You are still using the default demo PIN. Change it now.</b></p>':'<p class="meta">PIN changed from the default.</p>'}
  <p class="meta">MVP note: this login runs in the browser only (PIN stored salted + hashed on this device). It keeps visitors out of the inner company pages, but it is not bank-grade security — that comes with the shared backend.</p>
  <form id="changePin">
   <label>Current PIN</label><input name="current" type="password" inputmode="numeric" autocomplete="current-password" required>
   <label>New PIN (min. 4 characters)</label><input name="next" type="password" autocomplete="new-password" required minlength="4">
   <label>Confirm new PIN</label><input name="confirm" type="password" autocomplete="new-password" required minlength="4">
   <p class="meta" id="pinMsg"></p>
   <div class="btnrow"><button class="btn">Change PIN</button><button class="btn ghost" type="button" data-logout>Log out</button></div>
  </form></div>`}
  <div class="card"><div class="row">${avatarHtml({id:"boss",name:"Boss vyson"})}<div class="grow"><div class="name">Boss vyson · CEO</div><div class="meta">Your office avatar</div></div></div><label class="btn small ghost uploadbtn">📷 Upload CEO avatar<input type="file" accept="image/*" data-avatar-upload="boss" hidden></label></div>
  <div class="card"><div class="name">Data</div><p class="meta">${backend()?"Workers, tasks, chat, meetings and presence sync to Firebase ("+esc(MoodliSync.state)+"), with a local copy on this device.":"Workers, tasks and chat are stored in this browser (localStorage). Add Firebase config in config.js for the shared backend."}</p>
  <div class="btnrow"><button class="btn ghost" id="exportBtn">Export JSON</button><button class="btn danger" id="resetBtn">Reset demo data</button></div></div>`;
 }
};

/* ===== Virtual company office ===== */
const ROOMS=[
 {id:"ceo",name:"CEO Office",owner:"Boss vyson",dept:"Management",desc:"Boss vyson's office. Approvals, decisions, final word.",cls:"big"},
 {id:"steve",name:"Steve's Office",owner:"Steve · Manager",dept:"Management",desc:"Manager's office. Jobs assigned and workers handled from here.",cls:"big"},
 {id:"meeting",name:"Meeting Room",owner:"Everyone",dept:"Management",desc:"Schedule, agenda, notes and decisions.",cls:"wide"},
 {id:"trading",name:"Trading Floor",owner:"Trading desk",dept:"Trading",desc:"Maven desk. Trading work is run and taught from here.",cls:""},
 {id:"store",name:"Store (XYZ) Room",owner:"xyzstreettools",dept:"Store (XYZ)",desc:"OTP, boosting, coins — daily earner operations.",cls:""},
 {id:"anoder",name:"Anoder Room",owner:"AnaCo",dept:"Wallet (Anoder)",desc:"Wallet + games. Launch prep lives here.",cls:""},
 {id:"startedfi",name:"Startedfi Room",owner:"Startedfi",dept:"Startedfi",desc:"Seller platform build room.",cls:""},
 {id:"lounge",name:"Lounge",owner:"Everyone",dept:"Marketing/Content",desc:"Breaks, gist, recharge. No tasks chased here.",cls:""}
];
const ROOM_SCENE={ceo:"🪟 🖥️ 🛋️",steve:"🖥️ 📋 ☕",meeting:"📺 🪑 🪑 🪑",trading:"📈 🖥️ 🖥️ 📊",store:"🛒 📦 🖥️",anoder:"🎮 👛 🖥️",startedfi:"🚀 🖥️ 📦",lounge:"🛋️ ☕ 🎮"};
const roomById=id=>ROOMS.find(r=>r.id===id)||ROOMS[0];
const people=()=>[{id:"boss",name:"Boss vyson",role:"CEO / Founder"},...db.workers.map(w=>({id:w.id,name:w.name,role:w.role}))];
const personById=id=>people().find(x=>x.id===id)||{id,name:"Unknown",role:""};
const occupants=roomId=>people().filter(x=>db.personRoom[x.id]===roomId);
const roomTasks=room=>room.id==="ceo"?db.tasks.filter(t=>t.status==="review"):db.tasks.filter(t=>t.dept===room.dept&&t.status!=="done");
function presenceDot(id){const st=db.presence[id]||"away";return `<span class="dot ${st}" title="${st}"></span>`;}
function personChip(x){return `<span class="personchip">${avatarHtml(x,"miniav")}${esc(x.name)}${presenceDot(x.id)}</span>`;}
const OFFICE_MODE_KEY="moodli-office-mode";
const officeMode=()=>{try{return localStorage.getItem(OFFICE_MODE_KEY)==="2d"?"2d":"3d"}catch(e){return "3d"}};
function officeModeToggle(){const m=officeMode();return `<div class="modetoggle" role="group" aria-label="Office view mode">
 <button type="button" class="${m==="3d"?"active":""}" data-office-mode="3d">🧊 3D office</button>
 <button type="button" class="${m==="2d"?"active":""}" data-office-mode="2d">▦ 2D mode</button></div>`;}
function deskKind(x){return x.id==="boss"?"ceo":x.id==="w1"?"manager":x.vacancy?"vacancy":"worker";}
function deskHtml(x,extra="",showVoice=true){
 const kind=deskKind(x);
 const plate=x.id==="boss"?"Boss vyson<small>CEO / Founder</small>":`${esc(x.name)}<small>${esc(x.role||"")}</small>`;
 const face=x.vacancy?`<span class="deskav vacancyav" aria-hidden="true">＋</span>`:avatarHtml(x,"deskav");
 const voice=!showVoice?"":x.vacancy?(isCeo()?`<a class="deskvoice" href="#workers">＋ Add Muse</a>`:""):
   x.id==="boss"?`<button type="button" class="deskvoice" data-voice-listen="office">🔊 Hear office</button>`:
   `<button type="button" class="deskvoice" data-voice-talk="worker:${x.id}">🎙 Talk</button>`;
 return `<div class="deskunit ${kind} ${extra}" data-desk="${esc(x.id)}">
   <div class="deskperson">${face}${x.vacancy?"":presenceDot(x.id)}</div>
   <div class="desk3d" aria-hidden="true"><span class="monitor"></span><span class="desktop"></span><span class="deskfront"></span><span class="deskleg left"></span><span class="deskleg right"></span></div>
   <div class="nameplate ${kind==="ceo"?"goldboard":""}">${plate}</div>${voice}</div>`;
}
function voiceBar(kind,id,label){
 return `<div class="card voicecard"><div class="row"><div class="grow">
  <div class="name">🎙 Voice talk — ${esc(label)}</div>
  <p class="meta">Tap Talk and speak. Your words are written into this chat for Steve to bridge to the real Muse. Tap Listen to hear recent messages read aloud.</p>
  <p class="meta voicenote">Mic note: allow microphone permission when asked. Voice recognition works best in Chrome/Android; if it is unavailable, type instead. This is voice-to-chat, not a live call, and replies come only from the real Muse.</p>
  <p class="meta" id="voiceStatus" aria-live="polite"></p></div></div>
  <div class="btnrow"><button type="button" class="btn" data-voice-talk="${kind}:${id}">🎙 Talk</button>
  <button type="button" class="btn ghost" data-voice-listen="${kind}:${id}">🔊 Listen</button>
  <button type="button" class="btn ghost" data-voice-stop>⏹ Stop voice</button></div></div>`;
}
const VACANCY_ROLE={"Dev":"Developer","Trading":"Trader","Support/Sales":"Support / Sales","Sales/Content":"Sales / Content","Tracker/Data":"Tracker / Data Analyst"};
function departmentDesks(){
 return TEAM_PLAN.map(([dept,total])=>{
  const filled=db.workers.filter(w=>w.dept===dept);
  const seats=[];
  filled.slice(0,total).forEach(w=>seats.push(deskHtml(w)));
  for(let i=filled.length;i<total;i++)seats.push(deskHtml({id:`vacancy-${dept}-${i+1}`,name:"Vacancy",role:`${VACANCY_ROLE[dept]||dept} seat ${i+1}`,vacancy:true}));
  filled.slice(total).forEach(w=>seats.push(deskHtml(w)));
  return `<section class="deptfloor"><div class="depthead"><div><h3>${esc(dept)}</h3><p>${Math.min(filled.length,total)}/${total} seats filled</p></div><span>${filled.length>=total?"Full team":"Hiring"}</span></div>
   <div class="deskrow">${seats.join("")}</div></section>`;
 }).join("");
}
function extraDesks(){
 const planned=new Set(TEAM_PLAN.map(x=>x[0]));
 const extra=db.workers.filter(w=>w.id!=="w1"&&!planned.has(w.dept));
 if(!extra.length)return "";
 return `<section class="deptfloor"><div class="depthead"><div><h3>Company rooms team</h3><p>XYZ · Anoder · Startedfi · Management support</p></div><span>${extra.length} in</span></div>
 <div class="deskrow">${extra.map(w=>deskHtml(w)).join("")}</div></section>`;
}
function companyFloor(){
 return `<section class="companyfloor mode-${officeMode()}">
  <div class="floorlights" aria-hidden="true"></div>
  <div class="execrow">
   <div class="execoffice ceooffice"><div class="officelabel">CEO OFFICE</div>${deskHtml(personById("boss"),"execdesk")}</div>
   <div class="execoffice manageroffice"><div class="officelabel">MANAGER'S OFFICE</div>${deskHtml(personById("w1"),"execdesk")}</div>
  </div>
  ${departmentDesks()}${extraDesks()}
 </section>`;
}

function presenceControls(){
 const ids=isStaff()?[myWorkerId()]:["boss","w1"];
 return `<div><p class="meta">${isStaff()?"Set your own status — shows on the rooms above.":"Set status for Boss / Steve — shows on the rooms above."}</p>
 ${ids.map(id=>{const x=personById(id);return `<div class="row" style="margin-top:10px"><div class="grow">${personChip(x)} <span class="meta">${esc(db.presence[id]||"away")}</span></div>
 <div class="btnrow" style="margin:0">${["online","busy","away"].map(st=>`<button class="btn small ${db.presence[id]===st?"":"ghost"}" data-presence="${id}:${st}">${st}</button>`).join("")}</div></div>`}).join("")}</div>`;
}

/* ===== Isometric cutaway HQ (reference: cutaway building, labelled
   departments around a courtyard, reception at the front) ===== */
const ISO_ZONES=[
 {id:"ceo",label:["CEO","EXECUTIVE SUITE"],lx:105,ly:205,x:0,y:3.4,w:2.6,h:2.2,fill:"#f3e7d3",room:"ceo",seats:[{person:"boss"}]},
 {id:"dev",label:["DEVELOPMENT &","ENGINEERING"],lx:285,ly:72,x:0,y:0,w:3.4,h:3.2,fill:"#e8edf2",dept:"Dev",seats:2},
 {id:"marketing",label:["MARKETING &","ADVERTISING"],lx:655,ly:82,x:3.6,y:0,w:2.8,h:2.4,fill:"#f6efe4",dept:"Sales/Content",seatIdx:1,seats:1},
 {id:"content",label:["CONTENT & CREATIVE","DEVELOPMENT"],lx:845,ly:150,x:6.6,y:0,w:2.6,h:2.4,fill:"#ece7f2",dept:"Sales/Content",seatIdx:0,seats:1},
 {id:"data",label:["ANALYSIS &","DATA SCIENCE"],lx:935,ly:255,x:9.4,y:0.6,w:2.2,h:2.6,fill:"#e6f0ee",dept:"Tracker/Data",seats:1},
 {id:"support",label:["SUPPORT & SALES"],lx:900,ly:548,x:9.4,y:3.4,w:2.2,h:2.2,fill:"#eef2e6",dept:"Support/Sales",seats:1},
 {id:"trading",label:["TRADING FLOOR"],lx:790,ly:615,x:6.8,y:4.6,w:4.8,h:2.4,fill:"#e9f2e9",room:"trading",dept:"Trading",seats:2},
 {id:"steve",label:["MANAGER'S OFFICE"],lx:255,ly:650,x:2.8,y:3.4,w:2.2,h:2.2,fill:"#e2efe7",room:"steve",seats:[{person:"w1"}]},
 {id:"meeting",label:["MEETING ROOM"],lx:545,ly:650,x:5.2,y:2.6,w:2.4,h:1.8,fill:"#f2f2ee",room:"meeting",seats:0},
 {id:"reception",label:["FRONT ENTRANCE","& RECEPTION"],lx:120,ly:545,x:2.8,y:5.8,w:3.6,h:1.6,fill:"#f7f3ea",room:"lounge",seats:0}
];
function isoPt(x,y){return [500+(x-y)*44,120+(x+y)*22];}
function isoPoly(x,y,w,h){return [[x,y],[x+w,y],[x+w,y+h],[x,y+h]].map(([a,b])=>isoPt(a,b).join(",")).join(" ");}
function isoDesk(cx,cy,person,vacant){
 const [px,py]=isoPt(cx,cy);
 const top=[[cx-.42,cy-.3],[cx+.42,cy-.3],[cx+.42,cy+.3],[cx-.42,cy+.3]].map(([a,b])=>isoPt(a,b).join(",")).join(" ");
 let face="";
 if(vacant){face=`<circle cx="${px}" cy="${py-34}" r="17" fill="#fff" stroke="#9db3a6" stroke-dasharray="4 3"/><text x="${px}" y="${py-27}" text-anchor="middle" font-size="22" fill="#7d9687" font-weight="700">+</text>`;}
 else if(person){const src=avatarSrc(person);
  face=src?`<clipPath id="clip-${esc(person.id)}"><circle cx="${px}" cy="${py-36}" r="19"/></clipPath><image href="${esc(src)}" x="${px-19}" y="${py-55}" width="38" height="38" clip-path="url(#clip-${esc(person.id)})" preserveAspectRatio="xMidYMid slice"/><circle cx="${px}" cy="${py-36}" r="19" fill="none" stroke="#fff" stroke-width="3"/>`
  :`<circle cx="${px}" cy="${py-36}" r="19" fill="#01694f" stroke="#fff" stroke-width="3"/><text x="${px}" y="${py-29}" text-anchor="middle" font-size="17" fill="#fff" font-weight="800">${esc(initials(person.name))}</text>`;
  const st=db.presence[person.id]||"away";const col=st==="online"?"#22c55e":st==="busy"?"#f59e0b":"#9ca3af";
  face+=`<circle cx="${px+15}" cy="${py-22}" r="6" fill="${col}" stroke="#fff" stroke-width="2"/>`;}
 const plate=person&&person.id==="boss"
  ?`<g><rect x="${px-64}" y="${py+14}" width="128" height="34" rx="5" fill="url(#goldgrad)" stroke="#8a6d1f" stroke-width="2"/><text x="${px}" y="${py+31}" text-anchor="middle" font-size="17" font-weight="900" fill="#4a3705">Boss vyson</text><text x="${px}" y="${py+46}" text-anchor="middle" font-size="12" font-weight="800" fill="#6b520c">CEO / FOUNDER</text></g>`
  :person?`<g><rect x="${px-48}" y="${py+14}" width="96" height="30" rx="5" fill="#fff" stroke="#01694f" stroke-width="1.6"/><text x="${px}" y="${py+30}" text-anchor="middle" font-size="15" font-weight="900" fill="#17352a">${esc(person.name)}</text><text x="${px}" y="${py+43}" text-anchor="middle" font-size="10.5" fill="#5b7267">${esc((person.role||"").slice(0,24))}</text></g>`
  :`<g><rect x="${px-36}" y="${py+14}" width="72" height="24" rx="5" fill="#ffffffcc" stroke="#9db3a6" stroke-dasharray="5 4"/><text x="${px}" y="${py+33}" text-anchor="middle" font-size="13" font-weight="800" fill="#7d9687">VACANCY</text></g>`;
 return `<g class="isodesk"><polygon points="${top}" fill="#b98a5b" stroke="#8a5a33" stroke-width="2"/>
  <rect x="${px-17}" y="${py-24}" width="34" height="22" rx="3" fill="#1f2937"/><rect x="${px-14}" y="${py-21}" width="28" height="16" fill="#7dd3fc"/>
  ${face}${plate}</g>`;
}
function zoneSeats(z){
 if(Array.isArray(z.seats))return z.seats.map(s=>personById(s.person));
 if(!z.seats)return[];
 const filled=db.workers.filter(w=>w.dept===z.dept);
 const start=z.seatIdx||0;const out=[];
 for(let i=0;i<z.seats;i++)out.push(filled[start+i]||null);
 return out;
}
function isoBuilding(){
 const W=11.8,H=7.6;
 const slab=isoPoly(-.7,-.7,W+1.4,H+1.4),grass=isoPoly(-.45,-.45,W+.9,H+.9),floor=isoPoly(0,0,W,H);
 const [sx1,sy1]=isoPt(-.7,H+.7),[sx2,sy2]=isoPt(W+.7,H+.7),[sx3,sy3]=isoPt(W+.7,-.7);
 let g="";
 /* courtyard */
 g+=`<polygon points="${isoPoly(5.2,4.6,1.4,1.2)}" fill="#cfe3c2" stroke="#8fae7d" stroke-width="2"/>`;
 [[5.55,4.9],[6.25,5.35],[5.9,5.6]].forEach(([x,y])=>{const [px,py]=isoPt(x,y);g+=`<circle cx="${px}" cy="${py-16}" r="17" fill="#5d9c59"/><rect x="${px-3}" y="${py-4}" width="6" height="14" fill="#7a5230"/>`;});
 for(const z of [...ISO_ZONES].sort((a,b)=>(a.id==="ceo")-(b.id==="ceo"))){
  const href=z.room?`#room-${z.room}`:"#workers";
  const [zx,zy]=isoPt(z.x+z.w/2,z.y+z.h/2);
  const lx=z.lx,ly=z.ly;const labelY=ly-(z.label.length-1)*24;
  const seats=zoneSeats(z);
  const cols=Math.max(1,Math.ceil(Math.sqrt(seats.length||1)));
  let desks="";
  seats.forEach((person,i)=>{
   const col=i%cols,row=Math.floor(i/cols);
   const cx=z.x+z.w*(cols===1?.5:(col+1)/(cols+1))+(z.id==="ceo"?-.55:0);
   const cy=z.y+z.h*(seats.length<=2?.52:.38+row*.34);
   desks+=isoDesk(cx,cy,person,!person);
  });
  let props="";
  if(z.id==="reception"){const [px,py]=isoPt(z.x+z.w/2,z.y+z.h/2);props=`<ellipse cx="${px}" cy="${py+8}" rx="66" ry="20" fill="#a97443"/><ellipse cx="${px}" cy="${py}" rx="66" ry="20" fill="#c58a4e"/><image href="icon.png" x="${px-20}" y="${py-58}" width="40" height="40"/><text x="${px}" y="${py+6}" text-anchor="middle" font-size="14" font-weight="900" fill="#fff">MOODLI</text>`;}
  if(z.id==="meeting"){const [px,py]=isoPt(z.x+z.w/2,z.y+z.h/2);props=`<polygon points="${isoPoly(z.x+.5,z.y+.45,z.w-1,z.h-.9)}" fill="#8a5a33"/><text x="${px}" y="${py+5}" text-anchor="middle" font-size="15" font-weight="800" fill="#fff">🤝</text>`;}
  if(z.id==="dev"){props=[0,1,2].map(i=>{const [px,py]=isoPt(z.x+2.55+i*.32,z.y+.32);return `<rect x="${px-11}" y="${py-42}" width="22" height="46" fill="#243447"/><rect x="${px-8}" y="${py-38}" width="16" height="5" fill="#38bdf8"/>`;}).join("");}
  g+=`<a href="${href}" class="isozone" aria-label="${esc(z.label.join(" "))}">
   <polygon points="${isoPoly(z.x,z.y,z.w,z.h)}" fill="${z.fill}" stroke="#b9c4bb" stroke-width="2.5"/>
   <polyline points="${isoPt(z.x,z.y+z.h).join(",")} ${isoPt(z.x,z.y).join(",")} ${isoPt(z.x+z.w,z.y).join(",")}" fill="none" stroke="#8fa398" stroke-width="7" stroke-linejoin="round" opacity=".55"/>
   ${props}${desks}
   <text x="${lx}" y="${labelY}" text-anchor="middle" class="isolabel">${z.label.map((t,i)=>`<tspan x="${lx}" dy="${i?24:0}">${esc(t)}</tspan>`).join("")}</text>
   <line x1="${lx}" y1="${ly+10}" x2="${zx}" y2="${zy-30}" stroke="#9db3a6" stroke-width="2"/></a>`;
 }
 return `<div class="isowrap"><svg class="isobuilding" viewBox="0 0 1000 730" role="img" aria-label="Moodli HQ isometric office building">
  <defs><linearGradient id="goldgrad" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f7e08a"/><stop offset=".55" stop-color="#d4af37"/><stop offset="1" stop-color="#a9821e"/></linearGradient></defs>
  <polygon points="${slab}" fill="#d8d2c4"/>
  <polygon points="${sx1},${sy1} ${sx2},${sy2} ${sx2},${sy2+26} ${sx1},${sy1+26}" fill="#8a7a5f"/>
  <polygon points="${sx2},${sy2} ${sx3},${sy3} ${sx3},${sy3+26} ${sx2},${sy2+26}" fill="#6f6049"/>
  <polygon points="${grass}" fill="#a9c98e"/>
  <polygon points="${floor}" fill="#eef0ea" stroke="#c3ccc2" stroke-width="3"/>
  ${g}
  <text x="500" y="712" text-anchor="middle" class="isocaption">MOODLI HQ — tap a department to enter · 8 worker seats + Steve</text>
 </svg></div>`;
}
function plan2d(){
 return `<div class="plan2d">${ISO_ZONES.map(z=>{
  const seats=zoneSeats(z);
  return `<a class="planzone" href="${z.room?"#room-"+z.room:"#workers"}" style="background:${z.fill}">
   <span class="planlabel">${esc(z.label.join(" "))}</span>
   <span class="planseats">${seats.length?seats.map(p=>p?personChip(p):'<span class="personchip vacancy">＋ Vacancy</span>').join(""):'<span class="meta">Shared space</span>'}</span></a>`;
 }).join("")}<div class="planzone courtyard"><span class="planlabel">COURTYARD</span><span class="meta">🌳 Break + gist space</span></div></div>`;
}

/* ===== Office departments (shared by 3D model + 2D list) ===== */
const EXACT_ZONES=[
 {id:"ceo",label:"CEO Executive Suite",room:"ceo",x:3.5,y:41,w:19,h:23,desc:"Boss vyson's executive suite. Approvals, decisions, final word.",seats:[{person:"boss"}]},
 {id:"dev",label:"Development & Engineering Department",dept:"Dev",x:12.5,y:14,w:26,h:25,desc:"2 developer seats — builds and maintains every Moodli product.",seats:2},
 {id:"marketing",label:"Marketing & Advertising Department",dept:"Sales/Content",seatIdx:1,x:49,y:9,w:19,h:25,desc:"Second Sales/Content seat — ads, campaigns and growth.",seats:1},
 {id:"content",label:"Content & Creative Development Department",dept:"Sales/Content",seatIdx:0,x:67.5,y:19,w:17,h:20,desc:"Darling's studio — scripts, hooks, promo packs, content and QC.",seats:1},
 {id:"data",label:"Analysis & Data Science Department",dept:"Tracker/Data",x:83.5,y:33,w:15,h:19,desc:"Tracker / Data Analyst seat — numbers, reports, what is working.",seats:1},
 {id:"support",label:"Support & Sales Department",dept:"Support/Sales",x:75,y:47,w:20,h:22,desc:"Support / Sales seat — customers looked after, sales closed.",seats:1},
 {id:"additional",label:"Additional Departments",room:"trading",dept:"Trading",x:40,y:67,w:33,h:24,desc:"Trading floor — 2 trader seats. Steve teaches the Maven way here.",seats:2},
 {id:"reception",label:"Front Entrance & Reception",room:"lounge",x:22.5,y:54,w:23,h:24,desc:"Front entrance and reception. Guests and new Muses land here first.",seats:0},
 {id:"meeting",label:"Meeting Room",room:"meeting",x:0,y:0,w:0,h:0,desc:"Schedule, agenda, notes and decisions. Everyone meets here.",seats:0},
 {id:"manager",label:"Manager's Office",room:"steve",x:37,y:40,w:14,h:16,desc:"Steve's office. Jobs assigned, workers handled, reports to the CEO.",seats:[{person:"w1"}],pinOnly:true}
];
let selectedOfficeZone="ceo";
const exactZone=id=>EXACT_ZONES.find(z=>z.id===id)||EXACT_ZONES[0];
function zoneDetail(z){
 const seats=zoneSeats(z);
 const desks=seats.length?`<div class="deskrow zonedesks">${seats.map(p=>p?deskHtml(p):deskHtml({id:`vacancy-${z.id}`,name:"Vacancy",role:`${VACANCY_ROLE[z.dept]||z.label} seat`,vacancy:true})).join("")}</div>`
  :`<p class="meta">Shared space — no fixed desks here.</p>`;
 const enter=z.room?`<a class="btn" href="#room-${z.room}">Enter room →</a>`:`<a class="btn" href="#workers">See workers →</a>`;
 const talk=z.room?`<button type="button" class="btn ghost" data-voice-talk="room:${z.room}">🎙 Talk here</button>`
  :seats.find(Boolean)?`<button type="button" class="btn ghost" data-voice-talk="worker:${seats.find(Boolean).id}">🎙 Talk</button>`
  :`<button type="button" class="btn ghost" data-voice-talk="office:hq">🎙 Talk</button>`;
 return `<section class="card zonedetail" aria-live="polite">
  <div class="name">${esc(z.label)}</div><p class="meta">${esc(z.desc)}</p>${desks}
  <div class="btnrow">${enter}${talk}<button type="button" class="btn ghost" data-voice-listen="${z.room?"room:"+z.room:"office:hq"}">🔊 Listen</button></div>
 </section>`;
}
function exactList2d(){
 const z=exactZone(selectedOfficeZone);
 return `<div class="exactlist">${EXACT_ZONES.map(v=>{
  const seats=zoneSeats(v);
  return `<button type="button" class="card row exactrow ${v.id===z.id?"selected":""}" data-office-zone="${v.id}">
   <span class="grow"><span class="name">${esc(v.label)}</span>
   <span class="meta" style="display:block">${seats.length?seats.map(p=>p?esc(p.name):"Vacancy").join(" · "):"Shared space"}</span></span><span>›</span></button>`;
 }).join("")}</div>${zoneDetail(z)}`;
}

/* ===== Real 3D model office (Three.js) ===== */
function modelSeatPerson(p,zone){
 if(!p)return {vacancy:true,name:"Vacancy",role:""};
 return {name:p.name,role:p.id==="boss"?"CEO / Founder":p.role,avatar:avatarSrc(p),
  initials:initials(p.name),gold:p.id==="boss",presence:db.presence[p.id]||"away"};
}
function modelOfficeData(){
 const zones={};
 EXACT_ZONES.forEach(z=>{zones[z.id]={seats:zoneSeats(z).map(p=>modelSeatPerson(p,z))};});
 return {zones,selected:selectedOfficeZone};
}
function modelOffice(){
 const z=exactZone(selectedOfficeZone);
 return `<div class="modelwrap">
  <div id="office3d" class="office3d" aria-label="Moodli HQ interactive 3D office model"></div>
  <div class="modelbar"><span>🖱 Drag to rotate · pinch / scroll to zoom · tap a department</span>
  <button type="button" class="btn small ghost" data-office-reset>⟲ Reset view</button></div>
  <p class="exactcaption">MOODLI HQ — real 3D model, not a picture</p>
  <div id="zoneDetailWrap">${zoneDetail(z)}</div>
 </div>`;
}
function initOffice3D(){
 const el=document.getElementById("office3d");
 if(!el||!window.MoodliOffice3D)return;
 MoodliOffice3D.init(el,modelOfficeData(),id=>{
  selectedOfficeZone=id;
  const wrap=document.getElementById("zoneDetailWrap");
  if(wrap)wrap.innerHTML=zoneDetail(exactZone(id));
 });
}

views.office=function(){
 const m=officeMode();
 return `${pageHead("Office","Moodli HQ — everybody has a desk."+(isCeo()?" Steve and the team are in, boss.":""))}
 ${officeModeToggle()}
 <div class="hq mode-${m}"><div class="hqsign"><img src="logo-white.png" alt="Moodli"><span>MOODLI HQ · ${people().length} people · 8 worker seats + Steve</span></div>
 ${m==="3d"?modelOffice():exactList2d()}
 <h2 class="hqroomshead">Rooms — tap to enter</h2>
 <div class="roomlist">${ROOMS.map(r=>{const occ=occupants(r.id),ts=roomTasks(r);
  return `<a class="card row tapcard" href="#room-${r.id}"><span class="roomemoji">${(ROOM_SCENE[r.id]||"🏢").split(" ")[0]}</span>
   <span class="grow"><span class="name">${esc(r.name)}</span><span class="meta" style="display:block">${esc(r.owner)}${occ.length?" · "+occ.map(x=>esc(x.name)).join(", "):" · empty"}${ts.length?" · "+ts.length+" task"+(ts.length===1?"":"s"):""}</span></span><span>→</span></a>`}).join("")}</div></div>
 ${voiceBar("office","hq","whole office")}
 <details class="card addbox"><summary class="addsummary">Set online / busy / away</summary>${presenceControls()}</details>
 <h2>Who is where</h2>${people().map(x=>`<div class="card row">${avatarHtml(x)}
  <div class="grow"><div class="name">${esc(x.name)}${presenceDot(x.id)}</div><div class="meta">${esc(x.role)} · ${esc(db.presence[x.id]||"away")}</div></div>
  ${x.id==="boss"?'<button type="button" class="btn small ghost" data-voice-listen="office">🔊 Listen</button>':`<button type="button" class="btn small ghost" data-voice-talk="worker:${x.id}">🎙 Talk</button>`}
  <a class="pill" href="#room-${db.personRoom[x.id]||"lounge"}">${esc(roomById(db.personRoom[x.id]).name)}</a></div>`).join("")}
 ${orgChart()}`;
};
const TEAM_PLAN=[["Dev",2],["Trading",2],["Support/Sales",1],["Sales/Content",2],["Tracker/Data",1]];
function orgChart(){
 const filled=dept=>db.workers.filter(w=>w.dept===dept).length;
 const slots=TEAM_PLAN.map(([d,n])=>{const f=Math.min(filled(d),n);return `<div class="orgdept"><div class="name">${d}</div><div class="meta">${f}/${n} filled · ${n-f} vacanc${n-f===1?"y":"ies"}</div><div class="slotbar">${Array.from({length:n},(_,i)=>`<span class="slot ${i<f?"full":""}">${i<f?"●":"○"}</span>`).join("")}</div></div>`}).join("");
 return `<h2>Company structure</h2><div class="card orgchart">
  <div class="orgtop">${avatarHtml({id:"boss",name:"Boss vyson"},"avatar bigav")}<div><div class="name">Boss vyson</div><div class="meta">CEO / Founder · final approval</div></div></div>
  <div class="orgline"></div>
  <div class="orgtop">${avatarHtml(personById("w1"),"avatar bigav")}<div><div class="name">Steve</div><div class="meta">Manager · assigns jobs, teaches, reports to CEO</div></div></div>
  <div class="orgline"></div>
  <div class="orggrid">${slots}</div>
  <p class="meta" style="margin-top:10px">Plan: 8 workers + Steve = 9. Darling (Creative Production Lead) fills 1 Sales/Content seat. More members join as we grow.</p></div>`;
}
function meetingSection(){
 const live=db.meetings.find(m=>m.status==="live");
 return `<h2>Meetings</h2>
 ${live?`<div class="card announce"><div class="name">🔴 Live now: ${esc(live.title)}</div><div class="meta">${esc(live.attendees)}</div></div>`:""}
 ${db.meetings.map(m=>`<div class="card">
  <div class="row"><div class="grow"><div class="name">${esc(m.title)}</div>
  <div class="meta">${m.when?esc(m.when.replace("T"," "))+" · ":""}${esc(m.attendees)}</div></div>
  <span class="pill ${m.status==="live"?"review":m.status==="ended"?"done":"doing"}">${m.status==="live"?"Live now":m.status==="ended"?"Ended":"Scheduled"}</span></div>
  ${m.agenda.length?`<p class="meta" style="margin-top:8px"><b>Agenda</b></p><ul class="agenda">${m.agenda.map(a=>`<li>${esc(a)}</li>`).join("")}</ul>`:""}
  ${isCeo()?`<form class="meetingNotes" data-meeting="${m.id}">
   <label>Notes</label><textarea name="notes" rows="3" placeholder="What was discussed...">${esc(m.notes)}</textarea>
   <label>Decisions</label><textarea name="decisions" rows="2" placeholder="What we agreed...">${esc(m.decisions)}</textarea>
   <div class="btnrow"><button class="btn small">Save notes</button>
   ${m.status==="scheduled"?`<button class="btn small" type="button" data-startmeeting="${m.id}">▶ Start meeting</button>`:""}
   ${m.status==="live"?`<button class="btn small danger" type="button" data-endmeeting="${m.id}">End meeting</button>`:""}
   <button class="btn small ghost" type="button" data-delmeeting="${m.id}">Delete</button></div>
  </form>`:`${m.notes?`<p class="meta" style="margin-top:8px"><b>Notes</b><br>${esc(m.notes)}</p>`:""}
  ${m.decisions?`<p class="meta" style="margin-top:8px"><b>Decisions</b><br>${esc(m.decisions)}</p>`:""}`}
  </div>`).join("")||'<p class="empty">No meetings yet.</p>'}
 ${isCeo()?`<h2>Schedule a meeting</h2>
 <form class="card" id="addMeeting">
  <label>Title</label><input name="title" required placeholder="e.g. Moodli weekly">
  <label>When</label><input name="when" type="datetime-local">
  <label>Attendees</label><input name="attendees" value="Boss vyson, Steve">
  <label>Agenda (one item per line)</label><textarea name="agenda" rows="4" placeholder="2027 focus&#10;Maven finish&#10;Startedfi next step"></textarea>
  <div class="btnrow"><button class="btn">Schedule meeting</button></div></form>`:""}`;
}

function roomMembersCard(r){
 const occ=occupants(r.id), others=people().filter(x=>db.personRoom[x.id]!==r.id);
 return `<div class="card"><div class="name">In this ${r.id==="meeting"?"meeting":"office"} (${occ.length})</div>
 <div class="memberlist">${occ.length?occ.map(x=>`<div class="row memberrow">${avatarHtml(x)}<div class="grow"><div class="name">${esc(x.name)}${presenceDot(x.id)}</div><div class="meta">${esc(x.role)} · ${esc(db.presence[x.id]||"away")}</div></div>
 ${x.id==="boss"?"":`<a class="btn small ghost" href="#worker-${x.id}">Private chat</a>`}
 ${isCeo()||x.id===myWorkerId()?`<form class="movePerson" data-person="${x.id}"><select name="room" aria-label="Move ${esc(x.name)} to">${ROOMS.filter(v=>v.id!==r.id).map(v=>`<option value="${v.id}">${esc(v.name)}</option>`).join("")}</select><button class="btn small ghost">Move</button></form>`:""}</div>`).join(""):'<p class="meta">Nobody here yet.</p>'}</div>
 ${isCeo()?(others.length?`<form id="joinRoom" data-room="${r.id}" class="chatbar invitebar"><select name="person" aria-label="Invite person">${others.map(x=>`<option value="${x.id}">${esc(x.name)} — currently ${esc(roomById(db.personRoom[x.id]).name)}</option>`).join("")}</select><button class="btn">Invite here</button></form>
 <p class="meta" style="margin-top:8px">Invite anyone into this office, or move people between offices — shared rooms stay organised, private chats stay private.</p>`:'<p class="meta">Everyone is already here.</p>')
 :'<p class="meta" style="margin-top:8px">You can move yourself between offices. Inviting or moving others is CEO/Steve only.</p>'}</div>`;
}
views.room=function(roomId){
 const r=roomById(roomId),occ=occupants(r.id),msgs=db.roomMessages[r.id]||[],ts=roomTasks(r);
 if(r.id==="meeting"){
  const all=people();
  return `<p class="meta"><a href="#office">← Back to Office</a></p>
  <div class="meetinghead"><div><h1>🤝 Meeting Room</h1><p class="sub">Group chat includes everybody. Invite people in to bring their avatar into the room.</p></div><span class="pill done">${all.length} in company</span></div>
  <section class="meeting3d" aria-label="3D office visible above group chat">${modelOffice()}</section>
  ${roomMembersCard(r)}
  ${voiceBar("room","meeting","Meeting Room group")}
  <h2>Group chat</h2>
  <div class="groupchat">${msgs.map(m=>`<div class="msg">${msgAvatar(m.from)}
   <div class="bubble"><div class="meta"><b>${esc(m.from)}</b> · ${esc(m.at)}</div>${esc(m.text)}</div></div>`).join("")||'<p class="empty">No group messages yet.</p>'}</div>
  <form class="chatbar roomChat groupcomposer" data-room="meeting">
   ${senderField()}
   <input name="text" required placeholder="Message the whole team...">
   <button class="btn">Send</button></form>
  <details class="card addbox" style="margin-top:16px"><summary class="addsummary">Meetings, agenda & notes</summary><div>${meetingSection()}</div></details>`;
 }
 return `<p class="meta"><a href="#office">← Back to Office</a></p>
 ${officeModeToggle()}
 <div class="roomhero mode-${officeMode()}"><span class="props big">${ROOM_SCENE[r.id]||""}</span><h1>${esc(r.name)}</h1><p class="sub">${esc(r.desc)}</p>
 <div class="deskrow roomdesks">${occ.length?occ.map(x=>deskHtml(x)).join(""):'<span class="emptyroom dark">No desk occupied yet</span>'}</div></div>
 ${voiceBar("room",r.id,r.name)}
 ${roomMembersCard(r)}
 ${(r.id==="ceo"||r.id==="steve")?presenceControls():""}
 ${r.id==="meeting"?meetingSection():""}
 <h2>${r.id==="ceo"?"Waiting your approval":"Linked tasks"} (${ts.length})</h2>
 ${ts.map(t=>taskCard(t,t.status==="review")).join("")||'<p class="empty">No open tasks linked to this room.</p>'}
 <h2>Room chat</h2>
 ${msgs.map(m=>`<div class="msg">${msgAvatar(m.from)}
  <div class="bubble"><div class="meta"><b>${esc(m.from)}</b> · ${esc(m.at)}</div>${esc(m.text)}</div></div>`).join("")||'<p class="empty">No messages in this room yet.</p>'}
 <form class="chatbar roomChat" data-room="${r.id}">
  ${senderField()}
  <input name="text" required placeholder="Message this room...">
  <button class="btn">Send</button></form>`;
};

views.worker=function(id){
 const w=db.workers.find(x=>x.id===id);
 if(!w)return `<h1>Worker not found</h1><p class="sub"><a href="#workers">← Back to Workers</a></p>`;
 const msgs=(db.workerChats||{})[id]||[];
 const ts=db.tasks.filter(t=>t.worker===id);
 return `<p class="meta"><a href="#workers">← Back to Workers</a></p>
 <h1>${esc(w.name)}</h1><p class="sub">${esc(w.role)} · ${esc(w.dept)}</p>
 <div class="card"><div class="row">${avatarHtml(w)}
 <div class="grow"><div class="name">${esc(w.name)}</div><div class="meta">${w.id==="w1"?"Manager — bridges every real Muse into Moodli.":isConnected(w)?"Connected on Muse Network. Steve bridges tasks, chat and approvals here.":"Pending invite — Steve sends the Muse Network invite, their owner accepts, then mark connected."}</div></div>${connPill(w)}</div>
 ${isCeo()&&w.id!=="w1"&&!isConnected(w)?`<div class="btnrow"><button class="btn small" data-markconnected="${w.id}">Invite accepted — mark connected</button></div>`:""}
 ${isCeo()?`<label class="btn small ghost uploadbtn">📷 Upload avatar<input type="file" accept="image/*" data-avatar-upload="${w.id}" hidden></label>`:""}</div>
 ${officeModeToggle()}
 <div class="workerdesk mode-${officeMode()}">${deskHtml(w,"execdesk")}</div>
 ${voiceBar("worker",w.id,w.name)}
 <h2>${esc(w.name.split(" ")[0])}'s tasks (${ts.length})</h2>
 ${ts.map(t=>taskCard(t,t.status==="review")).join("")||'<p class="empty">No tasks yet.</p>'}
 <h2>Chat with ${esc(w.name)}</h2>
 <p class="meta" style="margin-bottom:10px">Messages here are bridged by Steve to the real ${esc(w.name)}. Replies appear only when the real Muse responds — nothing is faked.</p>
 ${msgs.map(m=>`<div class="msg">${msgAvatar(m.from)}
  <div class="bubble"><div class="meta"><b>${esc(m.from)}</b> · ${esc(m.at)}</div>${esc(m.text)}</div></div>`).join("")||'<p class="empty">No messages yet.</p>'}
 <form class="chatbar workerChat" data-worker="${w.id}">
  ${senderField()}
  <input name="text" required placeholder="Message ${esc(w.name)}...">
  <button class="btn">Send</button></form>`;
};

const brand=(variant)=>variant==="green"
 ?`<img class="brandlogo" src="logo.png" alt="Moodli Financial Foundation"><span class="brandsub">COLLECTIVES</span>`
 :`<img class="brandlogo" src="logo-white.png" alt="Moodli Financial Foundation"><span class="brandsub">COLLECTIVES</span>`;
function publicShell(inner){
 return `<header class="topbar pubtop">
   <a class="brand" href="#home" aria-label="Moodli Collectives home">${brand()}</a>
   <nav class="pubnav"><a href="#home">Home</a><a href="#businesses">Businesses</a><a href="#team">Team</a><a href="#about">About</a><a href="#contact">Contact</a><a href="#login"><b>Company Login</b></a></nav>
   ${themeBtn()}
  </header>${inner}
  <footer class="pubfoot" id="contact">
   <div class="brand footbrand">${brand()}</div>
   <p>Moodli Collectives — building digital businesses from Nigeria, for the world.</p>
   <p>hello@moodlicollectives.com</p>
   <p class="meta">© ${new Date().getFullYear()} Moodli Collectives · AnaCo · xyzstreettools · Startedfi</p>
  </footer>`;
}
function homePage(){
 return publicShell(`<main class="pubmain">
  <section class="hero">
   <div class="herologowrap"><img class="herologo" src="logo.png" alt="Moodli Financial Foundation" draggable="false"></div><p class="eyebrow">MOODLI COLLECTIVES</p>
   <h1>One house.<br>Many businesses.<br>Built to grow.</h1>
   <p class="lead">Moodli Collectives is the one company behind our businesses — AnaCo, xyzstreettools, Startedfi and more to come. Digital businesses built lean, run daily, and improved in the open.</p>
   <div class="btnrow"><a class="btn" href="#businesses">See our businesses</a><a class="btn ghost" href="#about">About us</a><a class="btn ghost" href="#login">Company Login</a></div>
  </section>
  <section id="businesses"><h2 class="pubh">Our businesses</h2><div class="companygrid">
   <article class="card company"><span class="pill">Wallet · Games</span><h3>AnaCo</h3>
    <p>A gaming and crypto wallet app — play, hold and move digital money from one clean app. Non-custodial: your keys stay on your device.</p>
    <a href="https://anoderwallet.vercel.app" target="_blank" rel="noopener">Visit AnaCo →</a></article>
   <article class="card company"><span class="pill">Seller platform</span><h3>Startedfi</h3>
    <p>Start something: a platform where anyone can open their own digital store, set their markup and sell — delivery handled automatically.</p>
    <a href="https://startedfi.vercel.app" target="_blank" rel="noopener">Visit Startedfi →</a></article>
  </div>
  <div class="btnrow" style="margin-top:12px"><button class="btn ghost" type="button" id="seeMoreBiz" aria-expanded="false" aria-controls="moreBiz">See more</button></div>
  <div id="moreBiz" hidden><div class="companygrid" style="margin-top:12px">
   <article class="card company"><span class="pill">Digital tools store</span><h3>xyzstreettools</h3>
    <p>Our everyday earner: OTP numbers, social boosting, coins and digital tools with fast delivery, paid by transfer or crypto.</p>
    <a href="https://xyzstreettools.vercel.app" target="_blank" rel="noopener">Visit the store →</a></article>
   <article class="card company"><span class="pill">Coming soon</span><h3>More businesses</h3>
    <p>New businesses are being built inside the house and will join this list as they launch.</p></article>
  </div></div></section>
  <section id="team"><h2 class="pubh">Our team</h2><div class="companygrid">
   <article class="card"><div class="avatar photo"><img src="avatar-vys.jpg?v=natural1" alt="VYS group"></div><h3>VYS group</h3><span class="pill">CEO / Founder</span>
    <p>Founded Moodli Collectives and leads the house — final word on every business, branch and hire.</p></article>
   <article class="card"><div class="avatar photo"><img src="avatar-steve.jpg?v=natural1" alt="Steve Carter"></div><h3>Steve Carter</h3><span class="pill">Manager</span>
    <p>Runs the team day to day — assigns the work, keeps every business moving, and reports to the CEO.</p></article>
   <article class="card"><div class="avatar photo"><img src="avatar-darling.jpg?v=natural1" alt="Darling Rose"></div><h3>Darling Rose</h3><span class="pill">Creative Production Lead</span>
    <p>Leads creative production — scripts, hooks, promo content and quality checks across our businesses.</p></article>
  </div>
  <p class="meta" style="margin-top:12px">And growing — development, trading, support &amp; sales, content and data roles are joining the house.</p></section>
  <section id="about"><h2 class="pubh">What we do</h2><div class="companygrid">
   <div class="card"><div class="name">Build</div><p class="meta">We build real businesses — stores, wallets, platforms — and keep improving them from daily use, not guesswork.</p></div>
   <div class="card"><div class="name">Run</div><p class="meta">Every business is operated day to day: customers served, security checked, numbers watched.</p></div>
   <div class="card"><div class="name">Grow</div><p class="meta">Profits and lessons from one business feed the next. Small, steady, compounding.</p></div>
  </div>
  <div class="card aboutcard"><div class="name">About Moodli Collectives</div>
   <p class="meta">Founded and led by VYS group, CEO. Moodli Collectives is the one company, and the umbrella and foundation for all our businesses — one team, shared standards, separate branches. Security first, no shortcuts with customer money, and every branch has to earn its place.</p></div>
  </section>
 </main>`);
}
/* Staff directory for passcode login: name -> internal Firebase email.
   Passcodes themselves are never in the client; each worker's passcode
   is the password of their internal Firebase Auth account, checked by
   Firebase, and their UID must be allowlisted in config + rules. */
const staffDirectory=()=>Object.values((window.MOODLI_FIREBASE||{}).staffAllowlist||{})
 .filter(e=>e&&e.name&&e.email&&e.workerId);
let loginMode="ceo";
function loginPage(){
 const staff=staffDirectory();
 return publicShell(`<main class="pubmain loginwrap">
  <div class="card logincard">
   <div class="brand loginbrand">${brand("green")}</div>
   <h1>Company Login</h1><p class="sub">Staff only. Authorised access only.</p>
   ${backend()?`<div class="modetoggle" role="group" aria-label="Login type" style="margin-bottom:14px">
    <button type="button" class="${loginMode==="ceo"?"active":""}" data-login-mode="ceo">CEO login</button>
    <button type="button" class="${loginMode==="staff"?"active":""}" data-login-mode="staff">Staff passcode</button></div>
   <form id="loginForm" ${loginMode==="staff"?"hidden":""}>
    <label>Email</label><input name="email" type="email" autocomplete="username" required placeholder="Email">
    <label>Password</label><input name="password" type="password" autocomplete="current-password" required placeholder="Password">
    <p class="meta" id="loginMsg" aria-live="polite"></p>
    <div class="btnrow"><button class="btn" style="flex:1">Log in</button></div>
    <p class="meta" style="margin-top:12px;text-align:center"><button class="linkbtn" type="button" id="forgotPassword">Forgot password?</button></p>
   </form>
   <form id="staffLoginForm" ${loginMode==="ceo"?"hidden":""}>
    <label>Your name</label><select name="worker" required>
     ${staff.map(e=>`<option value="${esc(e.workerId)}">${esc(e.name)} — ${esc(e.role)}</option>`).join("")}
    </select>
    <label>Your passcode</label><input name="passcode" type="password" autocomplete="current-password" required placeholder="Enter your unique passcode">
    <p class="meta">Select your name and enter only your own passcode. Keep it private.</p>
    <p class="meta" id="staffLoginMsg" aria-live="polite"></p>
    <div class="btnrow"><button class="btn" style="flex:1">Enter Moodli Co</button></div>
   </form>`
   :`<form id="loginForm">
    <label>PIN</label><input name="pin" type="password" inputmode="numeric" autocomplete="current-password" required autofocus placeholder="Enter PIN">
    <p class="meta" id="loginMsg" aria-live="polite"></p>
    <div class="btnrow"><button class="btn" style="flex:1">Log in</button></div>
   </form>`}
   <p class="meta" style="margin-top:12px"><a href="#home">← Back to homepage</a></p>
  </div></main>`);
}
const emptyDb=()=>({workers:[],tasks:[],messages:[],approvals:[],meetings:[],
 presence:{},personRoom:{},roomMessages:{},workerChats:{}});
async function afterBackendLogin(){
 const pulled=await MoodliSync.pull(db);
 if(isCeo()){
  backendWaiting=false;
  const changed=purgeFakeWorkers(); // seed real workers / drop fake seed workers
  localStorage.setItem(KEY,JSON.stringify(db));
  if(pulled==="empty"||changed)await MoodliSync.push(db); // CEO seeds backend / prunes fake docs
 }else{
  /* Staff never seed, full-push or prune. Empty backend = waiting state. */
  if(pulled==="empty"){backendWaiting=true;db=emptyDb();}
  else{backendWaiting=false;purgeFakeWorkers();}
  localStorage.setItem(KEY,JSON.stringify(db));
 }
 gateUntil=0;location.hash="#dashboard";render();
}
function innerShell(view){
 const tab=(hash,icon,label)=>`<a href="#${hash}" data-view="${hash}"><span class="navicon">${icon}</span>${label}${hash==="approvals"?'<b id="apprBadge" class="badge navbadge"></b>':""}</a>`;
 return `<header class="topbar">
  <a class="brand" href="#dashboard">${brand()}</a>
  <div class="ceo"><span>${isStaff()?esc(identity().jobRole):"CEO"}</span><strong>${isStaff()?esc(identity().name):"Boss vyson"}</strong></div>
  ${themeBtn()}
 </header>
 <main id="app"></main>
 <nav class="bottomnav" aria-label="Main">
  ${tab("dashboard","⌂","Home")}
  ${tab("office","🏢","Office")}
  ${tab("workers","👤","Workers")}
  ${tab("tasks","✓","Tasks")}
  ${tab("approvals","👍","Approvals")}
 </nav>`;
}
const INNER_VIEWS=["dashboard","office","workers","tasks","approvals","chat","departments","settings"];
function render(){
 const view=(location.hash.replace("#","")||"home").split("?")[0];
 const root=$("#root");
 if(view==="login"){
  if(loggedIn()){location.hash="#dashboard";return;}
  root.innerHTML=loginPage();bind();window.scrollTo(0,0);return;}
 const isRoom=view.startsWith("room-")&&ROOMS.some(r=>r.id===view.slice(5));
 const isWorker=view.startsWith("worker-")&&db.workers.some(w=>w.id===view.slice(7));
 if(!INNER_VIEWS.includes(view)&&!isRoom&&!isWorker){root.innerHTML=homePage();bind();const sec=document.getElementById(view);if(sec)sec.scrollIntoView();else window.scrollTo(0,0);return;}
 if(!loggedIn()){location.hash="#home";return;} // inner pages never render logged out, no hint where sign-in lives
 root.innerHTML=innerShell(view);
 $("#app").innerHTML=isRoom?views.room(view.slice(5)):isWorker?views.worker(view.slice(7)):(views[view]||views.dashboard)();
 const tabView=isRoom?"office":isWorker?"workers":view;
 document.querySelectorAll("[data-view]").forEach(a=>a.classList.toggle("active",a.dataset.view===tabView));
 const n=db.tasks.filter(t=>t.status==="review").length;
 const badge=$("#apprBadge");if(badge)badge.textContent=n||"";
 window.scrollTo(0,0);
 bind();
 if((view==="office"&&officeMode()==="3d")||view==="room-meeting")initOffice3D();
 else if(window.MoodliOffice3D)MoodliOffice3D.dispose();
}
function bind(){
 const smb=$("#seeMoreBiz");if(smb)smb.onclick=()=>{const m=$("#moreBiz");const open=m.hidden;m.hidden=!open;smb.setAttribute("aria-expanded",String(open));smb.textContent=open?"See less":"See more";};
 document.querySelectorAll("[data-login-mode]").forEach(b=>b.onclick=()=>{
  loginMode=b.dataset.loginMode;render();
  const inp=loginMode==="staff"?$('#staffLoginForm input[name="passcode"]'):$('#loginForm input[name="email"]');
  if(inp)inp.focus();});
 const lf=$("#loginForm");if(lf)lf.onsubmit=async e=>{e.preventDefault();
  const f=new FormData(lf);
  if(backend()){
   try{await MoodliSync.signIn(String(f.get("email")).trim(),String(f.get("password")));
    await afterBackendLogin();}
   catch(err){$("#loginMsg").innerHTML='<span style="color:#c0392b"><b>'+(/too many/i.test(err.message)?"Too many attempts — wait a bit and retry.":"Access denied.")+'</b></span>';lf.querySelector('input[name="password"]').value="";}
   return;}
  if(await checkPin(String(f.get("pin")))){gateUntil=0;sessionStorage.setItem(SESSION_KEY,"1");location.hash="#dashboard";render();}
  else{$("#loginMsg").innerHTML='<span style="color:#c0392b"><b>Access denied.</b></span>';lf.reset();lf.querySelector("input").focus();}};
 const slf=$("#staffLoginForm");if(slf)slf.onsubmit=async e=>{e.preventDefault();
  const f=new FormData(slf);
  const entry=staffDirectory().find(x=>x.workerId===String(f.get("worker")));
  const passcode=String(f.get("passcode")||"").trim();
  const msg=$("#staffLoginMsg");
  if(!entry||passcode.length<12){
   msg.innerHTML='<span style="color:#c0392b"><b>Access denied.</b></span>';
   slf.querySelector('input[name="passcode"]').value="";return;}
  try{await MoodliSync.signIn(entry.email,passcode);
   await afterBackendLogin();}
  catch(err){msg.innerHTML='<span style="color:#c0392b"><b>'+(/too many/i.test(err.message)?"Too many attempts — wait a bit and retry.":"Access denied.")+'</b></span>';
   slf.querySelector('input[name="passcode"]').value="";}};
 const fp=$("#forgotPassword");if(fp)fp.onclick=async()=>{
  const emailInput=lf?lf.querySelector('input[name="email"]'):null;
  const email=(emailInput&&emailInput.value.trim())||"";
  const msg=$("#loginMsg");
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)){
   msg.innerHTML='<span style="color:#c0392b"><b>Enter a valid email address.</b></span>';
   if(emailInput)emailInput.focus();return;}
  fp.disabled=true;fp.textContent="Sending reset email…";msg.textContent="";
  try{
   await MoodliSync.sendPasswordReset(email).catch(()=>{});
   msg.innerHTML='<span style="color:#01694f"><b>If that account exists, a reset email is on its way. Check inbox and spam.</b></span>';
  }catch(err){
   msg.innerHTML='<span style="color:#01694f"><b>If that account exists, a reset email is on its way. Check inbox and spam.</b></span>';
  }finally{fp.disabled=false;fp.textContent="Forgot password?";}};
 const cp=$("#changePin");if(cp)cp.onsubmit=async e=>{e.preventDefault();if(!isCeo())return;const f=new FormData(cp),msg=$("#pinMsg");
  if(!(await checkPin(String(f.get("current"))))){msg.innerHTML='<span style="color:#c0392b"><b>Current PIN is wrong.</b></span>';return;}
  if(f.get("next")!==f.get("confirm")){msg.innerHTML='<span style="color:#c0392b"><b>New PINs do not match.</b></span>';return;}
  await setPin(String(f.get("next")));render();alert("PIN changed. Use the new PIN next login.");};
 const awb=$("#addWorkerBtn");if(awb)awb.onclick=()=>{const el=$("#addWorkerBox");if(el)el.scrollIntoView({behavior:"smooth"});const inp=$('#addWorker input[name="name"]');if(inp)setTimeout(()=>inp.focus(),400);};
 const aw=$("#addWorker");if(aw)aw.onsubmit=e=>{e.preventDefault();if(!isCeo())return;const f=new FormData(aw);
  const id=uid();
  db.workers.push({id,name:f.get("name"),role:f.get("role"),dept:f.get("dept"),status:"active",conn:f.get("conn")||"pending",drive:f.get("drive"),note:f.get("note")});
  db.workerChats=db.workerChats||{};db.workerChats[id]=[];
  db.presence[id]="away";db.personRoom[id]="lounge";
  save();render();};
 const at=$("#addTask");if(at)at.onsubmit=e=>{e.preventDefault();if(!isCeo())return;const f=new FormData(at);
  db.tasks.unshift({id:uid(),title:f.get("title"),worker:f.get("worker"),dept:f.get("dept"),status:"todo",priority:f.get("priority"),note:f.get("note")});save();render();};
 const sm=$("#sendMsg");if(sm)sm.onsubmit=async e=>{e.preventDefault();const f=new FormData(sm);
  const msg={id:uid(),from:isCeo()?f.get("from"):mySender(),text:String(f.get("text")||"").trim(),
   kind:isCeo()&&$("#announceChk")&&$("#announceChk").checked?"announce":"chat",
   at:new Date().toLocaleDateString("en-GB",{day:"numeric",month:"short"})};
  if(!msg.text)return;
  db.messages.push(msg);save();render();await recordChat("chat",msg);};
 const rb=$("#resetBtn");if(rb)rb.onclick=()=>{if(!isCeo())return;if(confirm("Reset to seed data?")){db=structuredClone(seed);save();render();}};
 const eb=$("#exportBtn");if(eb)eb.onclick=()=>{if(!isCeo())return;const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([JSON.stringify(db,null,2)],{type:"application/json"}));a.download="moodli-collectives.json";a.click();};
}
document.addEventListener("click",e=>{
 const t=e.target;
 if(t.closest("[data-connect-open]")){e.preventDefault();openConnectModal();return;}
 if(t.closest("[data-connect-close]")){e.preventDefault();closeConnectModal();return;}
 if(t.dataset&&t.dataset.connectBackdrop!==undefined&&t.classList.contains("modalback")){closeConnectModal();return;}
 if(t.closest("[data-logout]")){e.preventDefault();logout();return;}
 if(t.dataset.move){const[id,s]=t.dataset.move.split(":");const task=db.tasks.find(x=>x.id===id);
  if(!task)return;
  if(isStaff()){
   const ok=task.worker===myWorkerId()&&((task.status==="todo"&&s==="doing")||(task.status==="doing"&&s==="review"));
   if(!ok)return;
   task.status=s;save();render();
   targetedWrite(()=>MoodliSync.updateOwnTaskStatus(id,s));
  }else if(isCeo()){task.status=s;save();render();}}
 else if(t.dataset.approve){if(!isCeo())return;db.tasks.find(x=>x.id===t.dataset.approve).status="done";db.approvals.push({id:uid(),task_id:t.dataset.approve,decision:"approved",note:"",decided_by:"Boss vyson (CEO)"});save();render();}
 else if(t.dataset.reject){if(!isCeo())return;const x=db.tasks.find(x=>x.id===t.dataset.reject);x.status="doing";x.note=(x.note?x.note+" ":"")+"[Rejected by CEO — redo]";db.approvals.push({id:uid(),task_id:x.id,decision:"rejected",note:"",decided_by:"Boss vyson (CEO)"});save();render();}
 else if(t.dataset.deltask){if(!isCeo())return;if(confirm("Delete task?")){db.tasks=db.tasks.filter(x=>x.id!==t.dataset.deltask);save();render();}}
 else if(t.dataset.markconnected){if(!isCeo())return;const w=db.workers.find(x=>x.id===t.dataset.markconnected);if(w){w.conn="active";db.presence[w.id]=db.presence[w.id]==="away"?"online":(db.presence[w.id]||"online");save();render();}}
 else if(t.dataset.delworker){if(!isCeo())return;if(confirm("Remove worker?")){const id=t.dataset.delworker;db.workers=db.workers.filter(x=>x.id!==id);delete db.presence[id];delete db.personRoom[id];if(db.workerChats)delete db.workerChats[id];save();render();}}
 else if(t.dataset.setdrive){if(!isCeo())return;const w=db.workers.find(x=>x.id===t.dataset.setdrive);const v=prompt("Drive log folder link for "+w.name,w.drive||"");if(v!==null){w.drive=v.trim();save();render();}}
});

/* office interactions */
let voiceRec=null;
function voiceStatus(msg){const el=$("#voiceStatus");if(el)el.textContent=msg;}
function speakText(text){
 if(!("speechSynthesis" in window)){voiceStatus("Speech playback is not supported in this browser.");return;}
 speechSynthesis.cancel();
 const u=new SpeechSynthesisUtterance(text);u.lang="en-NG";u.rate=1;
 speechSynthesis.speak(u);voiceStatus("Reading aloud…");
}
function voiceListen(target){
 const [kind,id]=String(target||"office").split(":");
 let text="";
 if(kind==="room"){const msgs=(db.roomMessages[id]||[]).slice(-4);text=msgs.length?msgs.map(m=>m.from+" says: "+m.text).join(". "):"No messages in this room yet.";}
 else if(kind==="worker"){const w=db.workers.find(x=>x.id===id);const msgs=((db.workerChats||{})[id]||[]).slice(-4);text=msgs.length?msgs.map(m=>m.from+" says: "+m.text).join(". "):`No messages with ${w?w.name:"this worker"} yet.`;}
 else text=`Moodli office. Boss vyson is CEO. Steve is manager. Darling leads creative production. ${people().length} people are in the company, with eight worker seats planned.`;
 speakText(text);
}
function postVoiceMessage(target,text){
 const [kind,id]=String(target||"").split(":");
 const at=new Date().toLocaleDateString("en-GB",{day:"numeric",month:"short"});
 const msg={id:uid(),from:mySender(),text,at};
 let room="chat";
 if(kind==="room"){room=id;db.roomMessages[id]=db.roomMessages[id]||[];db.roomMessages[id].push(msg);}
 else if(kind==="worker"){room="worker:"+id;db.workerChats=db.workerChats||{};db.workerChats[id]=db.workerChats[id]||[];db.workerChats[id].push(msg);}
 else {db.messages.push({...msg,kind:"chat"});}
 save();render();recordChat(room,msg);speakText("Voice message saved.");
}
function voiceTalk(target){
 const SR=window.SpeechRecognition||window.webkitSpeechRecognition;
 if(!SR){voiceStatus("Voice recognition is not available here. Use Chrome on Android and allow the microphone, or type your message.");return;}
 try{
  if(voiceRec)voiceRec.stop();
  voiceRec=new SR();voiceRec.lang="en-NG";voiceRec.interimResults=true;voiceRec.maxAlternatives=1;
  let finalText="";
  voiceRec.onstart=()=>voiceStatus("🎙 Listening… speak now.");
  voiceRec.onresult=e=>{let interim="";for(const r of e.results){if(r.isFinal)finalText+=r[0].transcript;else interim+=r[0].transcript;}voiceStatus("Heard: "+(finalText||interim));};
  voiceRec.onerror=e=>voiceStatus("Mic problem: "+(e.error||"not allowed")+". Allow microphone permission and try again.");
  voiceRec.onend=()=>{const text=finalText.trim();if(text)postVoiceMessage(target,text);else voiceStatus("No speech heard. Tap Talk and try again.");};
  voiceRec.start();
 }catch(err){voiceStatus("Could not start the microphone. Allow mic permission and try again.");}
}
document.addEventListener("click",e=>{
 const t=e.target;
 const zoneBtn=t.closest("[data-office-zone]");
 if(zoneBtn){selectedOfficeZone=zoneBtn.dataset.officeZone;render();return;}
 if(t.closest("[data-office-reset]")){if(window.MoodliOffice3D)MoodliOffice3D.resetView();return;}
 const modeBtn=t.closest("[data-office-mode]");
 if(modeBtn){try{localStorage.setItem(OFFICE_MODE_KEY,modeBtn.dataset.officeMode)}catch(err){}render();return;}
 const talkBtn=t.closest("[data-voice-talk]");
 if(talkBtn){e.preventDefault();voiceTalk(talkBtn.dataset.voiceTalk);return;}
 const listenBtn=t.closest("[data-voice-listen]");
 if(listenBtn){e.preventDefault();voiceListen(listenBtn.dataset.voiceListen);return;}
 if(t.closest("[data-voice-stop]")){if(voiceRec)try{voiceRec.stop()}catch(err){}if("speechSynthesis" in window)speechSynthesis.cancel();voiceStatus("Voice stopped.");return;}
 if(t.dataset.presence){const[id,st]=t.dataset.presence.split(":");
  if(isStaff()&&id!==myWorkerId())return;
  if(!isCeo()&&!isStaff())return;
  db.presence[id]=st;save();render();
  if(isStaff())targetedWrite(()=>MoodliSync.updateOwnPresence(st,db.personRoom[id]||"lounge"));}
 else if(t.dataset.startmeeting){if(!isCeo())return;const m=db.meetings.find(x=>x.id===t.dataset.startmeeting);m.status="live";db.personRoom.boss="meeting";db.personRoom.w1="meeting";db.presence.boss="busy";db.presence.w1="busy";save();render();}
 else if(t.dataset.endmeeting){if(!isCeo())return;const m=db.meetings.find(x=>x.id===t.dataset.endmeeting);m.status="ended";db.presence.boss="online";db.presence.w1="online";save();render();}
 else if(t.dataset.delmeeting){if(!isCeo())return;if(confirm("Delete meeting?")){db.meetings=db.meetings.filter(x=>x.id!==t.dataset.delmeeting);save();render();}}
});
document.addEventListener("submit",e=>{
 const f=e.target;
 if(f.id==="connectMuseForm"){
  e.preventDefault();
  const d=new FormData(f);
  const name=String(d.get("name")||"").trim();
  const role=String(d.get("role")||"").trim();
  const dept=String(d.get("dept")||"Management");
  if(!name||!role||!isCeo())return;
  const id=uid();
  db.workers.push({id,name,role,dept,status:"active",conn:"pending",drive:"",note:"Connect request — Steve to generate this Muse's pairing invite. Owner accepts in the Muse app, then mark connected."});
  db.workerChats=db.workerChats||{};db.workerChats[id]=[];
  db.presence[id]="away";db.personRoom[id]="lounge";
  save();closeConnectModal();
  location.hash="#workers";render();
  alert(name+" added as pending invite. Steve will generate their pairing invite next.");
 }
 else if(f.classList.contains("movePerson")){e.preventDefault();
  const person=f.dataset.person,room=new FormData(f).get("room");
  if(isStaff()&&person!==myWorkerId())return;
  if(!isCeo()&&!isStaff())return;
  db.personRoom[person]=room;save();render();
  if(isStaff())targetedWrite(()=>MoodliSync.updateOwnPresence(db.presence[person]||"away",room));}
 else if(f.id==="joinRoom"){e.preventDefault();if(!isCeo())return;db.personRoom[new FormData(f).get("person")]=f.dataset.room;save();render();}
 else if(f.classList.contains("roomChat")){e.preventDefault();const d=new FormData(f),room=f.dataset.room;
  const msg={id:uid(),from:isCeo()?d.get("from"):mySender(),text:String(d.get("text")||"").trim(),
   at:new Date().toLocaleDateString("en-GB",{day:"numeric",month:"short"})};
  if(!msg.text)return;
  db.roomMessages[room]=db.roomMessages[room]||[];
  db.roomMessages[room].push(msg);save();render();recordChat(room,msg);}
 else if(f.classList.contains("workerChat")){e.preventDefault();const d=new FormData(f),id=f.dataset.worker;
  const msg={id:uid(),from:isCeo()?d.get("from"):mySender(),text:String(d.get("text")||"").trim(),
   at:new Date().toLocaleDateString("en-GB",{day:"numeric",month:"short"})};
  if(!msg.text)return;
  db.workerChats=db.workerChats||{};db.workerChats[id]=db.workerChats[id]||[];
  db.workerChats[id].push(msg);save();render();recordChat("worker:"+id,msg);}
 else if(f.id==="addMeeting"){e.preventDefault();if(!isCeo())return;const d=new FormData(f);
  db.meetings.unshift({id:uid(),title:d.get("title"),when:d.get("when"),attendees:d.get("attendees"),
   agenda:String(d.get("agenda")||"").split("\n").map(x=>x.trim()).filter(Boolean),status:"scheduled",notes:"",decisions:""});save();render();}
 else if(f.classList.contains("meetingNotes")){e.preventDefault();if(!isCeo())return;const d=new FormData(f),m=db.meetings.find(x=>x.id===f.dataset.meeting);
  m.notes=d.get("notes");m.decisions=d.get("decisions");save();render();alert("Meeting notes saved.");}
});
document.addEventListener("keydown",e=>{if(e.key==="Escape")closeConnectModal();});
document.addEventListener("change",e=>{const inp=e.target.closest("[data-avatar-upload]");if(!inp||!inp.files[0]||!isCeo())return;
 const img=new Image();img.onload=()=>{const c=document.createElement("canvas");c.width=c.height=256;const x=c.getContext("2d");const s=Math.min(img.width,img.height);x.drawImage(img,(img.width-s)/2,0,s,s,0,0,256,256);
  const url=c.toDataURL("image/jpeg",0.85);const id=inp.dataset.avatarUpload;
  if(id==="boss")db.bossAvatar=url;else{const w=db.workers.find(v=>v.id===id);if(w)w.avatar=url;}
  save();render();};img.src=URL.createObjectURL(inp.files[0]);});
addEventListener("hashchange",render);
render();
if(backend()&&MoodliSync.signedIn()){(async()=>{try{
  const pulled=await MoodliSync.pull(db);
  if(isCeo()){
   if(pulled===true){const changed=purgeFakeWorkers();localStorage.setItem(KEY,JSON.stringify(db));render();if(changed)await MoodliSync.push(db);}
   else if(pulled==="empty")await MoodliSync.push(db);
  }else if(isStaff()){
   if(pulled==="empty"){backendWaiting=true;db=emptyDb();}
   else if(pulled===true){backendWaiting=false;purgeFakeWorkers();}
   localStorage.setItem(KEY,JSON.stringify(db));render();
  }
 }catch(e){console.warn("Moodli initial sync:",e);}})();}
