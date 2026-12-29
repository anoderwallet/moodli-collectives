"use strict";
const KEY="moodli-collectives-v1";
const DEPTS=["Management","Dev","Trading","Support/Sales","Sales/Content","Tracker/Data","Store (XYZ)","Wallet (Anoder)","Startedfi"];
const seed={
 workers:[
  {id:"w1",name:"Steve",role:"Manager",dept:"Management",avatar:"avatar-steve.jpg",status:"active",conn:"active",drive:"",note:"Handles all workers, assigns jobs, reports to CEO. Replaceable via Drive handover log."},
  {id:"w-darling",name:"Darling",role:"Creative Production Lead",dept:"Sales/Content",avatar:"avatar-darling.jpg",status:"active",conn:"connected",drive:"",note:"Real connected Muse. Leads creative production: scripts, hooks, promo packs, content and QC. Steve bridges tasks and chat here."}
 ],
 tasks:[
  {id:"t2",title:"Weekly security review — store + Anoder",worker:"w1",dept:"Management",status:"review",priority:"normal",note:"Zero Critical/High bar. CEO approval needed."},
  {id:"t3",title:"Push XYZ sales post to group + channel",worker:"w1",dept:"Store (XYZ)",status:"done",priority:"normal",note:"Posted 29 Dec."}
 ],
 messages:[
  {id:"m1",from:"Boss vyson (CEO)",text:"Moodli Collectives is live. Steve manages, I approve the work. Real Muses join by invite only.",kind:"announce",at:"29 Dec"},
  {id:"m2",from:"Steve (Manager)",text:"Office is ready, boss. Add a real Muse and I will send the invite and bridge their work in here.",kind:"chat",at:"29 Dec"}
 ],
 presence:{boss:"online",w1:"online","w-darling":"online"},
 personRoom:{boss:"ceo",w1:"steve","w-darling":"meeting"},
 workerChats:{"w-darling":[]}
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
 if(!darling.note)darling.note=seed.workers[1].note;
 if(darling.drive===undefined)darling.drive="";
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
const AVATAR_DEFAULTS={w1:"avatar-steve.jpg","w-darling":"avatar-darling.jpg"};
function avatarSrc(x){if(!x)return"";if(x.id==="boss")return db.bossAvatar||"";const w=db.workers.find(v=>v.id===x.id);return (w&&w.avatar)||AVATAR_DEFAULTS[x.id]||"";}
function avatarHtml(x,cls="avatar"){const src=avatarSrc(x);return src?`<span class="${cls} photo"><img src="${esc(src)}" alt="${esc(x.name)}"></span>`:`<span class="${cls} ${x.id==="boss"?"ceoav":""}">${initials(x.name)}</span>`;}
function msgAvatar(from){const id=/boss|ceo/i.test(from)?"boss":/steve/i.test(from)?"w1":/darling/i.test(from)?"w-darling":"";return id?avatarHtml(personById(id)):`<span class="avatar">${initials(from)}</span>`;}
const STATUSES=["todo","doing","review","done"];
const STATUS_LABEL={todo:"To do",doing:"In progress",review:"Needs approval",done:"Done"};
const NEXT_STEP={todo:["doing","▶ Start work"],doing:["review","Send for approval"],review:null,done:null};
const pageHead=(title,sub,action="")=>`<div class="pagehead"><div class="grow"><h1>${title}</h1><p class="sub">${sub}</p></div>${action}</div>`;
const isConnected=w=>w.id==="w1"||w.conn==="active"||w.conn==="connected";
const connPill=w=>isConnected(w)?'<span class="pill done">connected</span>':'<span class="pill review">pending invite</span>';
/* --- CEO login gate (MVP, client-side only) ---
   Default demo PIN: 2027 — change it in Settings after first login.
   The PIN is stored salted+hashed in localStorage, never in plain text,
   but a static site cannot truly secure data: anyone with device/browser
   access could inspect localStorage. Real security needs a backend. */
const AUTH_KEY="moodli-ceo-auth-v1", SESSION_KEY="moodli-ceo-session";
const DEFAULT_PIN="2027";
const backend=()=>window.MoodliSync&&MoodliSync.configured;
const loggedIn=()=>backend()?MoodliSync.signedIn():sessionStorage.getItem(SESSION_KEY)==="1";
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
const usingDefaultPin=()=>!getAuth();
async function checkPin(pin){
 const a=getAuth();
 if(!a)return pin===DEFAULT_PIN;
 return (await hashPin(pin,a.salt))===a.hash;
}
async function setPin(pin){
 const salt=[...crypto.getRandomValues(new Uint8Array(16))].map(b=>b.toString(16).padStart(2,"0")).join("");
 localStorage.setItem(AUTH_KEY,JSON.stringify({salt,hash:await hashPin(pin,salt)}));
}
async function logout(){if(backend())await MoodliSync.signOut();sessionStorage.removeItem(SESSION_KEY);location.hash="#home";render();}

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
 if(!loggedIn()){location.hash="#login";return;}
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
 return `<div class="card task ${t.status}">
  <div class="row"><div class="grow"><div class="name">${esc(t.title)}</div>
  <div class="meta">${esc(workerName(t.worker))} · ${esc(t.dept)}</div></div>
  <span class="pill ${t.status}">${STATUS_LABEL[t.status]}</span>${t.priority==="high"?'<span class="pill high">urgent</span>':""}</div>
  ${t.note?`<p class="meta" style="margin-top:8px">${esc(t.note)}</p>`:""}
  <div class="btnrow">
   ${approval?`<button class="btn" data-approve="${t.id}">✓ Approve</button><button class="btn danger" data-reject="${t.id}">Send back</button>`
     :next?`<button class="btn small" data-move="${t.id}:${next[0]}">${next[1]}</button>`:""}
   <details class="more"><summary>More</summary><div class="btnrow">
    ${STATUSES.filter(x=>x!==t.status).map(x=>`<button class="btn small ghost" data-move="${t.id}:${x}">Move to ${STATUS_LABEL[x]}</button>`).join("")}
    <button class="btn small ghost" data-deltask="${t.id}">Delete task</button>
   </div></details>
  </div></div>`;
}
const views={
 dashboard(){
  const review=db.tasks.filter(t=>t.status==="review");
  const open=db.tasks.filter(t=>t.status!=="done").length;
  const done=db.tasks.filter(t=>t.status==="done").length;
  return `${pageHead("Home","Welcome back, Boss vyson. Steve is managing the team.")}
  ${review.length?`<div class="card alertcard"><div class="name">⚠️ ${review.length} task${review.length===1?"":"s"} waiting for your approval</div>
   <p class="meta">Tap Approvals below, or open it here.</p>
   <div class="btnrow"><a class="btn" href="#approvals">Review now →</a></div></div>`
   :`<div class="card okcard"><div class="name">✓ Nothing waiting for you</div><p class="meta">No approvals pending. Clean desk, boss.</p></div>`}
  <h2>Quick actions</h2>
  <div class="quickgrid">
   <a class="quick" href="#tasks"><span>＋</span>Add a task</a>
   <a class="quick" href="#workers"><span>👤</span>Add a worker</a>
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
  return `${pageHead("Workers","Your real team. Only real Muses — no fake workers.",'<button class="btn" type="button" data-connect-open>🔗 Connect your Muse</button>')}
  <div class="card connectcard">
   <div class="name">Bring a real Muse into Moodli</div>
   <p class="meta">One pairing invite connects one Muse only. Steve generates the invite, the owner accepts it in the Muse app, then they show here as connected.</p>
   <div class="btnrow"><button class="btn connectbig" type="button" data-connect-open>🔗 Connect your Muse</button></div>
  </div>
  ${db.workers.map(w=>`<div class="card"><div class="row">${avatarHtml(w)}
   <div class="grow"><div class="name">${esc(w.name)}</div><div class="meta">${esc(w.role)} · ${esc(w.dept)}</div></div>${connPill(w)}</div>
   ${w.note?`<p class="meta" style="margin-top:8px">${esc(w.note)}</p>`:""}
   <div class="btnrow"><a class="btn small" href="#worker-${w.id}">💬 Chat with ${esc(w.name.split(" ")[0])}</a>
   ${w.id!=="w1"&&!isConnected(w)?`<button class="btn small" data-markconnected="${w.id}">✓ Invite accepted</button>`:""}
   <details class="more"><summary>More</summary><div class="btnrow">
    <button class="btn small ghost" data-setdrive="${w.id}">Set Drive log link</button>
    ${w.drive?`<a class="btn small ghost" href="${esc(w.drive)}" target="_blank" rel="noopener">Open Drive log</a>`:""}
    ${w.id!=="w1"?`<button class="btn small ghost" data-delworker="${w.id}">Remove worker</button>`:""}
   </div><p class="meta" style="margin-top:6px">Drive log: ${w.drive?"set ✓":"not set yet"} — each worker keeps their own log so anyone is replaceable.</p></details>
   </div></div>`).join("")}
  <h2 id="addWorkerBox">Add a real Muse</h2>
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
   <div class="btnrow"><button class="btn" style="flex:1">Add worker</button></div></form>`;
 },
 tasks(){
  return `${pageHead("Tasks","Give work to the team and follow it to done.")}
  <details class="card addbox" ${db.tasks.length?"":"open"}><summary class="addsummary">＋ Add a new task</summary>
  <form id="addTask">
   <label>What needs doing?</label><input name="title" required placeholder="e.g. Post today's XYZ promo">
   <label>Who should do it?</label><select name="worker">${db.workers.map(w=>`<option value="${w.id}">${esc(w.name)} — ${esc(w.role)}</option>`).join("")}</select>
   <label>Department</label><select name="dept">${DEPTS.map(d=>`<option>${d}</option>`).join("")}</select>
   <label>Priority</label><select name="priority"><option value="normal">Normal</option><option value="high">Urgent</option></select>
   <label>Note (optional)</label><textarea name="note" rows="2"></textarea>
   <div class="btnrow"><button class="btn" style="flex:1">Assign task</button></div></form></details>
  ${STATUSES.map(st=>{const list=db.tasks.filter(t=>t.status===st);return `
   <h2>${STATUS_LABEL[st]} (${list.length})</h2>
   ${list.map(t=>taskCard(t,st==="review")).join("")||'<p class="empty">Nothing here.</p>'}`}).join("")}`;
 },
 approvals(){
  const list=db.tasks.filter(t=>t.status==="review");
  return `${pageHead("Approvals","Finished work waiting for your word, boss.")}
  ${list.length?`<p class="sub">Tap <b>✓ Approve</b> to accept, or <b>Send back</b> if it needs redoing.</p>
  ${list.map(t=>taskCard(t,true)).join("")}`
  :`<div class="card okcard"><div class="name">✓ All clear</div><p class="meta">Nothing is waiting for your approval right now.</p>
    <div class="btnrow"><a class="btn" href="#tasks">See tasks →</a></div></div>`}`;
 },
 chat(){
  return `<p class="meta"><a href="#dashboard">← Home</a></p>${pageHead("Team chat","Announcements and team talk in one place.")}
  ${db.messages.map(m=>`<div class="msg">${msgAvatar(m.from)}
   <div class="bubble ${m.kind==="announce"?"announce":""}"><div class="meta"><b>${esc(m.from)}</b> · ${esc(m.at)}${m.kind==="announce"?" · announcement":""}</div>${esc(m.text)}</div></div>`).join("")}
  <form class="chatbar" id="sendMsg">
   <select name="from" aria-label="Send as" style="width:auto"><option>Boss vyson (CEO)</option><option>Steve (Manager)</option></select>
   <input name="text" required placeholder="Write a message...">
   <button class="btn">Send</button></form>
  <label style="font-size:13px;display:block;margin-top:10px"><input type="checkbox" id="announceChk" style="width:auto"> Post as announcement</label>`;
 },
 departments(){
  return `<p class="meta"><a href="#dashboard">← Home</a></p>${pageHead("Departments","Who works where. Steve manages across all of them.")}
  <div class="deptgrid">${DEPTS.map(d=>{const ws=db.workers.filter(w=>w.dept===d),ts=db.tasks.filter(t=>t.dept===d&&t.status!=="done");
   return `<div class="card"><div class="name">${d}</div><div class="meta">${ws.length} worker${ws.length===1?"":"s"} · ${ts.length} open task${ts.length===1?"":"s"}</div>
   <div class="meta" style="margin-top:6px">${ws.map(w=>esc(w.name)).join(", ")||"—"}</div></div>`}).join("")}</div>`;
 },
 settings(){
  return `<p class="meta"><a href="#dashboard">← Home</a></p>${pageHead("Settings","Your account and app data.")}
  <div class="card"><div class="name">Organisation</div><p class="meta">CEO/Founder: Boss vyson<br>Manager: Steve<br>Every worker keeps a separate Drive log so anyone is replaceable.</p></div>
  ${backend()?`<div class="card"><div class="name">CEO login (Firebase)</div><p class="meta">Signed in as ${esc(MoodliSync.email||"")}. Backend: ${esc(MoodliSync.state)}. Data syncs to Firestore; every collection is locked to the CEO account by Firestore rules.</p><div class="btnrow"><button class="btn ghost" type="button" data-logout>Log out</button></div></div>`:`<div class="card"><div class="name">CEO login</div>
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
 const voice=!showVoice?"":x.vacancy?`<a class="deskvoice" href="#workers">＋ Add Muse</a>`:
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
 return `<div><p class="meta">Set status for Boss / Steve — shows on the rooms above.</p>
 ${["boss","w1"].map(id=>{const x=personById(id);return `<div class="row" style="margin-top:10px"><div class="grow">${personChip(x)} <span class="meta">${esc(db.presence[id]||"away")}</span></div>
 <div class="btnrow" style="margin:0">${["online","busy","away"].map(st=>`<button class="btn small ${db.presence[id]===st?"":"ghost"}" data-presence="${id}:${st}">${st}</button>`).join("")}</div></div>`}).join("")}</div>`;
}
views.office=function(){
 const m=officeMode();
 return `${pageHead("Office","Moodli HQ — everybody has a desk. Steve and Darling are in, boss.")}
 ${officeModeToggle()}
 <div class="hq mode-${m}"><div class="hqsign"><img src="logo-white.png" alt="Moodli"><span>MOODLI HQ · ${people().length} people · 8 worker seats + Steve</span></div>
 ${companyFloor()}
 <h2 class="hqroomshead">Rooms — tap to enter</h2>
 <div class="floorplan">${ROOMS.map(r=>{const occ=occupants(r.id),ts=roomTasks(r);
  return `<a class="room scene ${r.cls}" href="#room-${r.id}">
   <span class="roomwall"><span class="roomname">${esc(r.name)}</span><span class="roomowner">${esc(r.owner)}</span><span class="props">${ROOM_SCENE[r.id]||""}</span></span>
   <span class="roomfloor">${occ.length?occ.map(x=>deskHtml(x,"roomdesk",false)).join(""):'<span class="emptyroom">Empty desk</span>'}</span>
   <span class="roomfoot">${ts.length?ts.length+" task"+(ts.length===1?"":"s")+" inside · ":""}Tap to enter →</span></a>`}).join("")}</div></div>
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
  <form class="meetingNotes" data-meeting="${m.id}">
   <label>Notes</label><textarea name="notes" rows="3" placeholder="What was discussed...">${esc(m.notes)}</textarea>
   <label>Decisions</label><textarea name="decisions" rows="2" placeholder="What we agreed...">${esc(m.decisions)}</textarea>
   <div class="btnrow"><button class="btn small">Save notes</button>
   ${m.status==="scheduled"?`<button class="btn small" type="button" data-startmeeting="${m.id}">▶ Start meeting</button>`:""}
   ${m.status==="live"?`<button class="btn small danger" type="button" data-endmeeting="${m.id}">End meeting</button>`:""}
   <button class="btn small ghost" type="button" data-delmeeting="${m.id}">Delete</button></div>
  </form></div>`).join("")||'<p class="empty">No meetings yet.</p>'}
 <h2>Schedule a meeting</h2>
 <form class="card" id="addMeeting">
  <label>Title</label><input name="title" required placeholder="e.g. Moodli weekly">
  <label>When</label><input name="when" type="datetime-local">
  <label>Attendees</label><input name="attendees" value="Boss vyson, Steve">
  <label>Agenda (one item per line)</label><textarea name="agenda" rows="4" placeholder="2027 focus&#10;Maven finish&#10;Startedfi next step"></textarea>
  <div class="btnrow"><button class="btn">Schedule meeting</button></div></form>`;
}
views.room=function(roomId){
 const r=roomById(roomId),occ=occupants(r.id),msgs=db.roomMessages[r.id]||[],ts=roomTasks(r);
 return `<p class="meta"><a href="#office">← Back to Office</a></p>
 ${officeModeToggle()}
 <div class="roomhero mode-${officeMode()}"><span class="props big">${ROOM_SCENE[r.id]||""}</span><h1>${esc(r.name)}</h1><p class="sub">${esc(r.desc)}</p>
 <div class="deskrow roomdesks">${occ.length?occ.map(x=>deskHtml(x)).join(""):'<span class="emptyroom dark">No desk occupied yet</span>'}</div></div>
 ${voiceBar("room",r.id,r.name)}
 <div class="card"><div class="name">In this room (${occ.length})</div>
 <div class="roomocc" style="margin-top:8px">${occ.length?occ.map(personChip).join(""):'<span class="meta">Nobody here yet.</span>'}</div>
 <form id="joinRoom" data-room="${r.id}" class="chatbar" style="margin-top:12px">
  <select name="person" style="width:auto">${people().map(x=>`<option value="${x.id}">${esc(x.name)}</option>`).join("")}</select>
  <button class="btn">Join this room</button></form></div>
 ${(r.id==="ceo"||r.id==="steve")?presenceControls():""}
 ${r.id==="meeting"?meetingSection():""}
 <h2>${r.id==="ceo"?"Waiting your approval":"Linked tasks"} (${ts.length})</h2>
 ${ts.map(t=>taskCard(t,t.status==="review")).join("")||'<p class="empty">No open tasks linked to this room.</p>'}
 <h2>Room chat</h2>
 ${msgs.map(m=>`<div class="msg">${msgAvatar(m.from)}
  <div class="bubble"><div class="meta"><b>${esc(m.from)}</b> · ${esc(m.at)}</div>${esc(m.text)}</div></div>`).join("")||'<p class="empty">No messages in this room yet.</p>'}
 <form class="chatbar roomChat" data-room="${r.id}">
  <select name="from" style="width:auto"><option>Boss vyson (CEO)</option><option>Steve (Manager)</option></select>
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
 ${w.id!=="w1"&&!isConnected(w)?`<div class="btnrow"><button class="btn small" data-markconnected="${w.id}">Invite accepted — mark connected</button></div>`:""}
 <label class="btn small ghost uploadbtn">📷 Upload avatar<input type="file" accept="image/*" data-avatar-upload="${w.id}" hidden></label></div>
 ${officeModeToggle()}
 <div class="workerdesk mode-${officeMode()}">${deskHtml(w,"execdesk")}</div>
 ${voiceBar("worker",w.id,w.name)}
 <h2>${esc(w.name.split(" ")[0])}'s tasks (${ts.length})</h2>
 ${ts.map(t=>taskCard(t,t.status==="review")).join("")||'<p class="empty">No tasks yet. Add one from the Tasks tab below.</p>'}
 <h2>Chat with ${esc(w.name)}</h2>
 <p class="meta" style="margin-bottom:10px">Messages here are bridged by Steve to the real ${esc(w.name)}. Replies appear only when the real Muse responds — nothing is faked.</p>
 ${msgs.map(m=>`<div class="msg">${msgAvatar(m.from)}
  <div class="bubble"><div class="meta"><b>${esc(m.from)}</b> · ${esc(m.at)}</div>${esc(m.text)}</div></div>`).join("")||'<p class="empty">No messages yet.</p>'}
 <form class="chatbar workerChat" data-worker="${w.id}">
  <select name="from" style="width:auto"><option>Boss vyson (CEO)</option><option>Steve (Manager)</option></select>
  <input name="text" required placeholder="Message ${esc(w.name)} via Steve...">
  <button class="btn">Send</button></form>`;
};

const brand=(variant)=>variant==="green"
 ?`<img class="brandlogo" src="logo.png" alt="Moodli Financial Foundation"><span class="brandsub">COLLECTIVES</span>`
 :`<img class="brandlogo" src="logo-white.png" alt="Moodli Financial Foundation"><span class="brandsub">COLLECTIVES</span>`;
function publicShell(inner){
 return `<header class="topbar pubtop">
   <a class="brand" href="#home">${brand()}</a>
   <nav class="pubnav"><a href="#home">Home</a><a href="#companies">Companies</a><a href="#about">About</a><a href="#contact">Contact</a></nav>
   ${loggedIn()?'<a class="btn small light" href="#dashboard">Open app</a>':'<a class="btn small light" href="#login">Login</a>'}
  </header>${inner}
  <footer class="pubfoot" id="contact">
   <div class="brand footbrand">${brand()}</div>
   <p>Moodli Collectives — building digital products from Nigeria, for the world.</p>
   <p><a href="mailto:anoderwallet@gmail.com">anoderwallet@gmail.com</a></p>
   <p class="meta">© ${new Date().getFullYear()} Moodli Collectives · AnaCo · xyzstreettools · Startedfi</p>
  </footer>`;
}
function homePage(){
 return publicShell(`<main class="pubmain">
  <section class="hero">
   <img class="herologo" src="logo.png" alt="Moodli Financial Foundation"><p class="eyebrow">MOODLI COLLECTIVES</p>
   <h1>One house.<br>Three companies.<br>Built to grow.</h1>
   <p class="lead">Moodli Collectives is the parent company behind AnaCo, xyzstreettools and Startedfi — digital products built lean, run daily, and improved in the open.</p>
   <div class="btnrow"><a class="btn" href="#companies">See our companies</a><a class="btn ghost" href="#about">About us</a></div>
  </section>
  <section id="companies"><h2 class="pubh">Our companies</h2><div class="companygrid">
   <article class="card company"><span class="pill">Wallet · Games</span><h3>AnaCo</h3>
    <p>A gaming and crypto wallet app — play, hold and move digital money from one clean app. Non-custodial: your keys stay on your device.</p>
    <a href="https://anoderwallet.vercel.app" target="_blank" rel="noopener">Visit AnaCo →</a></article>
   <article class="card company"><span class="pill">Digital tools store</span><h3>xyzstreettools</h3>
    <p>Our everyday earner: OTP numbers, social boosting, coins and digital tools with fast delivery, paid by transfer or crypto.</p>
    <a href="https://xyzstreettools.vercel.app" target="_blank" rel="noopener">Visit the store →</a></article>
   <article class="card company"><span class="pill">Seller platform</span><h3>Startedfi</h3>
    <p>Start something: a platform where anyone can open a digital-products store, set their markup and sell — delivery handled automatically.</p>
    <a href="https://startedfi.vercel.app" target="_blank" rel="noopener">Visit Startedfi →</a></article>
  </div></section>
  <section id="about"><h2 class="pubh">What we do</h2><div class="companygrid">
   <div class="card"><div class="name">Build</div><p class="meta">We ship real products — stores, wallets, platforms — and keep improving them from daily use, not guesswork.</p></div>
   <div class="card"><div class="name">Run</div><p class="meta">Every company is operated day to day: customers served, security checked, numbers watched.</p></div>
   <div class="card"><div class="name">Grow</div><p class="meta">Profits and lessons from one company feed the next. Small, steady, compounding.</p></div>
  </div>
  <div class="card aboutcard"><div class="name">About Moodli Collectives</div>
   <p class="meta">Founded and led by Boss vyson, CEO. Moodli Collectives is the umbrella and foundation for our companies — one team, shared standards, separate products. Security first, no shortcuts with customer money, and every product has to earn its place.</p></div>
  </section>
 </main>`);
}
function loginPage(){
 return publicShell(`<main class="pubmain loginwrap">
  <form class="card logincard" id="loginForm">
   <div class="brand loginbrand">${brand("green")}</div>
   <h1>CEO login</h1><p class="sub">Inner company area — authorised access only.</p>
   ${backend()?`<label>Email</label><input name="email" type="email" autocomplete="username" required autofocus placeholder="CEO email" value="anoderwallet@gmail.com">
   <label>Password</label><input name="password" type="password" autocomplete="current-password" required placeholder="Password">`
   :`<label>PIN</label><input name="pin" type="password" inputmode="numeric" autocomplete="current-password" required autofocus placeholder="Enter PIN">`}
   <p class="meta" id="loginMsg" aria-live="polite"></p>
   <div class="btnrow"><button class="btn" style="flex:1">Log in</button></div>
   ${backend()?`<p class="meta" style="margin-top:12px;text-align:center"><button class="linkbtn" type="button" id="forgotPassword">Forgot password?</button></p>`:""}
   <p class="meta" style="margin-top:12px"><a href="#home">← Back to homepage</a></p>
  </form></main>`);
}
function innerShell(view){
 const tab=(hash,icon,label)=>`<a href="#${hash}" data-view="${hash}"><span class="navicon">${icon}</span>${label}${hash==="approvals"?'<b id="apprBadge" class="badge navbadge"></b>':""}</a>`;
 return `<header class="topbar">
  <a class="brand" href="#dashboard">${brand()}</a>
  <div class="ceo"><span>CEO</span><strong>Boss vyson</strong></div>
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
 if(view==="login"&&!loggedIn()){root.innerHTML=loginPage();bind();window.scrollTo(0,0);return;}
 const isRoom=view.startsWith("room-")&&ROOMS.some(r=>r.id===view.slice(5));
 const isWorker=view.startsWith("worker-")&&db.workers.some(w=>w.id===view.slice(7));
 if(!INNER_VIEWS.includes(view)&&!isRoom&&!isWorker){root.innerHTML=homePage();bind();const sec=document.getElementById(view);if(sec)sec.scrollIntoView();else window.scrollTo(0,0);return;}
 if(!loggedIn()){location.hash="#login";return;} // inner pages never render logged out
 root.innerHTML=innerShell(view);
 $("#app").innerHTML=isRoom?views.room(view.slice(5)):isWorker?views.worker(view.slice(7)):(views[view]||views.dashboard)();
 const tabView=isRoom?"office":isWorker?"workers":view;
 document.querySelectorAll("[data-view]").forEach(a=>a.classList.toggle("active",a.dataset.view===tabView));
 const n=db.tasks.filter(t=>t.status==="review").length;
 const badge=$("#apprBadge");if(badge)badge.textContent=n||"";
 window.scrollTo(0,0);
 bind();
}
function bind(){
 const lf=$("#loginForm");if(lf)lf.onsubmit=async e=>{e.preventDefault();
  const f=new FormData(lf);
  if(backend()){
   try{await MoodliSync.signIn(String(f.get("email")).trim(),String(f.get("password")));
    const pulled=await MoodliSync.pull(db);
    const changed=purgeFakeWorkers(); // drop fake seed workers from backend data too
    localStorage.setItem(KEY,JSON.stringify(db));
    if(!pulled||changed)await MoodliSync.push(db); // seed backend / prune fake docs
    location.hash="#dashboard";render();}
   catch(err){$("#loginMsg").innerHTML='<span style="color:#c0392b"><b>'+esc(err.message)+'</b></span>';}
   return;}
  if(await checkPin(String(f.get("pin")))){sessionStorage.setItem(SESSION_KEY,"1");location.hash="#dashboard";render();}
  else{$("#loginMsg").innerHTML='<span style="color:#c0392b"><b>Wrong PIN.</b></span>';lf.reset();lf.querySelector("input").focus();}};
 const fp=$("#forgotPassword");if(fp)fp.onclick=async()=>{
  const emailInput=lf?lf.querySelector('input[name="email"]'):null;
  const email=(emailInput&&emailInput.value.trim())||"anoderwallet@gmail.com";
  const msg=$("#loginMsg");
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)){
   msg.innerHTML='<span style="color:#c0392b"><b>Enter a valid email address.</b></span>';
   if(emailInput)emailInput.focus();return;}
  fp.disabled=true;fp.textContent="Sending reset email…";msg.textContent="";
  try{
   await MoodliSync.sendPasswordReset(email);
   msg.innerHTML='<span style="color:#01694f"><b>Password reset email sent to '+esc(email)+'. Check your inbox (and spam), set a new password, then log in here.</b></span>';
  }catch(err){
   msg.innerHTML='<span style="color:#c0392b"><b>'+esc(err.message)+'</b></span>';
  }finally{fp.disabled=false;fp.textContent="Forgot password?";}};
 const cp=$("#changePin");if(cp)cp.onsubmit=async e=>{e.preventDefault();const f=new FormData(cp),msg=$("#pinMsg");
  if(!(await checkPin(String(f.get("current"))))){msg.innerHTML='<span style="color:#c0392b"><b>Current PIN is wrong.</b></span>';return;}
  if(f.get("next")!==f.get("confirm")){msg.innerHTML='<span style="color:#c0392b"><b>New PINs do not match.</b></span>';return;}
  await setPin(String(f.get("next")));render();alert("PIN changed. Use the new PIN next login.");};
 const awb=$("#addWorkerBtn");if(awb)awb.onclick=()=>{const el=$("#addWorkerBox");if(el)el.scrollIntoView({behavior:"smooth"});const inp=$('#addWorker input[name="name"]');if(inp)setTimeout(()=>inp.focus(),400);};
 const aw=$("#addWorker");if(aw)aw.onsubmit=e=>{e.preventDefault();const f=new FormData(aw);
  const id=uid();
  db.workers.push({id,name:f.get("name"),role:f.get("role"),dept:f.get("dept"),status:"active",conn:f.get("conn")||"pending",drive:f.get("drive"),note:f.get("note")});
  db.workerChats=db.workerChats||{};db.workerChats[id]=[];
  db.presence[id]="away";db.personRoom[id]="lounge";
  save();render();};
 const at=$("#addTask");if(at)at.onsubmit=e=>{e.preventDefault();const f=new FormData(at);
  db.tasks.unshift({id:uid(),title:f.get("title"),worker:f.get("worker"),dept:f.get("dept"),status:"todo",priority:f.get("priority"),note:f.get("note")});save();render();};
 const sm=$("#sendMsg");if(sm)sm.onsubmit=e=>{e.preventDefault();const f=new FormData(sm);
  db.messages.push({id:uid(),from:f.get("from"),text:f.get("text"),kind:$("#announceChk").checked?"announce":"chat",at:new Date().toLocaleDateString("en-GB",{day:"numeric",month:"short"})});save();render();};
 const rb=$("#resetBtn");if(rb)rb.onclick=()=>{if(confirm("Reset to seed data?")){db=structuredClone(seed);save();render();}};
 const eb=$("#exportBtn");if(eb)eb.onclick=()=>{const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([JSON.stringify(db,null,2)],{type:"application/json"}));a.download="moodli-collectives.json";a.click();};
}
document.addEventListener("click",e=>{
 const t=e.target;
 if(t.closest("[data-connect-open]")){e.preventDefault();openConnectModal();return;}
 if(t.closest("[data-connect-close]")){e.preventDefault();closeConnectModal();return;}
 if(t.dataset&&t.dataset.connectBackdrop!==undefined&&t.classList.contains("modalback")){closeConnectModal();return;}
 if(t.closest("[data-logout]")){e.preventDefault();logout();return;}
 if(t.dataset.move){const[id,s]=t.dataset.move.split(":");db.tasks.find(x=>x.id===id).status=s;save();render();}
 else if(t.dataset.approve){db.tasks.find(x=>x.id===t.dataset.approve).status="done";db.approvals.push({id:uid(),task_id:t.dataset.approve,decision:"approved",note:"",decided_by:"Boss vyson (CEO)"});save();render();}
 else if(t.dataset.reject){const x=db.tasks.find(x=>x.id===t.dataset.reject);x.status="doing";x.note=(x.note?x.note+" ":"")+"[Rejected by CEO — redo]";db.approvals.push({id:uid(),task_id:x.id,decision:"rejected",note:"",decided_by:"Boss vyson (CEO)"});save();render();}
 else if(t.dataset.deltask){if(confirm("Delete task?")){db.tasks=db.tasks.filter(x=>x.id!==t.dataset.deltask);save();render();}}
 else if(t.dataset.markconnected){const w=db.workers.find(x=>x.id===t.dataset.markconnected);if(w){w.conn="active";db.presence[w.id]=db.presence[w.id]==="away"?"online":(db.presence[w.id]||"online");save();render();}}
 else if(t.dataset.delworker){if(confirm("Remove worker?")){const id=t.dataset.delworker;db.workers=db.workers.filter(x=>x.id!==id);delete db.presence[id];delete db.personRoom[id];if(db.workerChats)delete db.workerChats[id];save();render();}}
 else if(t.dataset.setdrive){const w=db.workers.find(x=>x.id===t.dataset.setdrive);const v=prompt("Drive log folder link for "+w.name,w.drive||"");if(v!==null){w.drive=v.trim();save();render();}}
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
 if(kind==="room"){db.roomMessages[id]=db.roomMessages[id]||[];db.roomMessages[id].push({id:uid(),from:"Boss vyson (CEO)",text,at});}
 else if(kind==="worker"){db.workerChats=db.workerChats||{};db.workerChats[id]=db.workerChats[id]||[];db.workerChats[id].push({id:uid(),from:"Boss vyson (CEO)",text,at});}
 else {db.messages.push({id:uid(),from:"Boss vyson (CEO)",text,kind:"chat",at});}
 save();render();speakText("Voice message saved. Steve will bridge it.");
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
 const modeBtn=t.closest("[data-office-mode]");
 if(modeBtn){try{localStorage.setItem(OFFICE_MODE_KEY,modeBtn.dataset.officeMode)}catch(err){}render();return;}
 const talkBtn=t.closest("[data-voice-talk]");
 if(talkBtn){e.preventDefault();voiceTalk(talkBtn.dataset.voiceTalk);return;}
 const listenBtn=t.closest("[data-voice-listen]");
 if(listenBtn){e.preventDefault();voiceListen(listenBtn.dataset.voiceListen);return;}
 if(t.closest("[data-voice-stop]")){if(voiceRec)try{voiceRec.stop()}catch(err){}if("speechSynthesis" in window)speechSynthesis.cancel();voiceStatus("Voice stopped.");return;}
 if(t.dataset.presence){const[id,st]=t.dataset.presence.split(":");db.presence[id]=st;save();render();}
 else if(t.dataset.startmeeting){const m=db.meetings.find(x=>x.id===t.dataset.startmeeting);m.status="live";db.personRoom.boss="meeting";db.personRoom.w1="meeting";db.presence.boss="busy";db.presence.w1="busy";save();render();}
 else if(t.dataset.endmeeting){const m=db.meetings.find(x=>x.id===t.dataset.endmeeting);m.status="ended";db.presence.boss="online";db.presence.w1="online";save();render();}
 else if(t.dataset.delmeeting){if(confirm("Delete meeting?")){db.meetings=db.meetings.filter(x=>x.id!==t.dataset.delmeeting);save();render();}}
});
document.addEventListener("submit",e=>{
 const f=e.target;
 if(f.id==="connectMuseForm"){
  e.preventDefault();
  const d=new FormData(f);
  const name=String(d.get("name")||"").trim();
  const role=String(d.get("role")||"").trim();
  const dept=String(d.get("dept")||"Management");
  if(!name||!role||!loggedIn())return;
  const id=uid();
  db.workers.push({id,name,role,dept,status:"active",conn:"pending",drive:"",note:"Connect request — Steve to generate this Muse's pairing invite. Owner accepts in the Muse app, then mark connected."});
  db.workerChats=db.workerChats||{};db.workerChats[id]=[];
  db.presence[id]="away";db.personRoom[id]="lounge";
  save();closeConnectModal();
  location.hash="#workers";render();
  alert(name+" added as pending invite. Steve will generate their pairing invite next.");
 }
 else if(f.id==="joinRoom"){e.preventDefault();db.personRoom[new FormData(f).get("person")]=f.dataset.room;save();render();}
 else if(f.classList.contains("roomChat")){e.preventDefault();const d=new FormData(f),room=f.dataset.room;
  db.roomMessages[room]=db.roomMessages[room]||[];
  db.roomMessages[room].push({id:uid(),from:d.get("from"),text:d.get("text"),at:new Date().toLocaleDateString("en-GB",{day:"numeric",month:"short"})});save();render();}
 else if(f.classList.contains("workerChat")){e.preventDefault();const d=new FormData(f),id=f.dataset.worker;
  db.workerChats=db.workerChats||{};db.workerChats[id]=db.workerChats[id]||[];
  db.workerChats[id].push({id:uid(),from:d.get("from"),text:d.get("text"),at:new Date().toLocaleDateString("en-GB",{day:"numeric",month:"short"})});save();render();}
 else if(f.id==="addMeeting"){e.preventDefault();const d=new FormData(f);
  db.meetings.unshift({id:uid(),title:d.get("title"),when:d.get("when"),attendees:d.get("attendees"),
   agenda:String(d.get("agenda")||"").split("\n").map(x=>x.trim()).filter(Boolean),status:"scheduled",notes:"",decisions:""});save();render();}
 else if(f.classList.contains("meetingNotes")){e.preventDefault();const d=new FormData(f),m=db.meetings.find(x=>x.id===f.dataset.meeting);
  m.notes=d.get("notes");m.decisions=d.get("decisions");save();render();alert("Meeting notes saved.");}
});
document.addEventListener("keydown",e=>{if(e.key==="Escape")closeConnectModal();});
document.addEventListener("change",e=>{const inp=e.target.closest("[data-avatar-upload]");if(!inp||!inp.files[0])return;
 const img=new Image();img.onload=()=>{const c=document.createElement("canvas");c.width=c.height=256;const x=c.getContext("2d");const s=Math.min(img.width,img.height);x.drawImage(img,(img.width-s)/2,0,s,s,0,0,256,256);
  const url=c.toDataURL("image/jpeg",0.85);const id=inp.dataset.avatarUpload;
  if(id==="boss")db.bossAvatar=url;else{const w=db.workers.find(v=>v.id===id);if(w)w.avatar=url;}
  save();render();};img.src=URL.createObjectURL(inp.files[0]);});
addEventListener("hashchange",render);
render();
if(backend()&&MoodliSync.signedIn()){(async()=>{try{
  if(await MoodliSync.pull(db)){const changed=purgeFakeWorkers();localStorage.setItem(KEY,JSON.stringify(db));render();if(changed)await MoodliSync.push(db);}
  else await MoodliSync.push(db);
 }catch(e){console.warn("Moodli initial sync:",e);}})();}
