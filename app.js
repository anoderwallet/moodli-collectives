"use strict";
const KEY="moodli-collectives-v1";
const DEPTS=["Management","Trading","Store (XYZ)","Wallet (Anoder)","Startedfi","Content","Support"];
const seed={
 workers:[
  {id:"w1",name:"Steve",role:"Manager",dept:"Management",status:"active",drive:"",note:"Handles all workers, assigns jobs, reports to CEO. Replaceable via Drive handover log."},
  {id:"w2",name:"Trading Muse",role:"Trading trainee",dept:"Trading",status:"training",drive:"",note:"Learning trading first-hand from Steve. Own Drive log from day one."},
  {id:"w3",name:"Darling",role:"Laptop PA",dept:"Management",status:"active",drive:"",note:"Laptop-side worker."}
 ],
 tasks:[
  {id:"t1",title:"Teach Trading Muse: Maven rules + risk cap",worker:"w2",dept:"Trading",status:"doing",priority:"high",note:"$35 max risk, $10 profitable day, never hold through news."},
  {id:"t2",title:"Weekly security review — store + Anoder",worker:"w1",dept:"Management",status:"review",priority:"normal",note:"Zero Critical/High bar. CEO approval needed."},
  {id:"t3",title:"Push XYZ sales post to group + channel",worker:"w1",dept:"Store (XYZ)",status:"done",priority:"normal",note:"Posted 29 Dec."},
  {id:"t4",title:"Set up Drive log folder for Trading Muse",worker:"w1",dept:"Trading",status:"todo",priority:"normal",note:"Separate Drive like Steve, so replaceable."}
 ],
 messages:[
  {id:"m1",from:"Boss vyson (CEO)",text:"Moodli Collectives is live. Steve manages, everybody gets a role, I approve the work.",kind:"announce",at:"29 Dec"},
  {id:"m2",from:"Steve (Manager)",text:"Welcome team. Tasks are on the board — check your assignments.",kind:"chat",at:"29 Dec"}
 ]
};
let db;
try{db=JSON.parse(localStorage.getItem(KEY))||structuredClone(seed)}catch(e){db=structuredClone(seed)}
const save=()=>{localStorage.setItem(KEY,JSON.stringify(db));if(window.MoodliSync)MoodliSync.queuePush(db);};
db.approvals=db.approvals||[];
/* --- virtual office data (migrates older saved data) --- */
db.presence=db.presence||{boss:"online",w1:"online",w2:"busy",w3:"away"};
db.personRoom=db.personRoom||{boss:"ceo",w1:"steve",w2:"trading",w3:"lounge"};
db.roomMessages=db.roomMessages||{
 ceo:[{id:"rm1",from:"Steve (Manager)",text:"Morning boss. Approvals are on your desk when you are ready.",at:"29 Dec"}],
 steve:[{id:"rm2",from:"Steve (Manager)",text:"My office — knock anytime. I assign jobs from here.",at:"29 Dec"}],
 meeting:[{id:"rm3",from:"Boss vyson (CEO)",text:"First Moodli meeting soon. Agenda: 2027 focus, Maven finish, Startedfi.",at:"29 Dec"}]
};
db.meetings=db.meetings||[{id:"mt1",title:"Moodli weekly — CEO + Steve",when:"",attendees:"Boss vyson, Steve",agenda:["2027 focus check","Maven Phase 2 finish","XYZ + Startedfi push"],status:"scheduled",notes:"",decisions:""}];

const $=s=>document.querySelector(s);
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,6);
const workerName=id=>(db.workers.find(w=>w.id===id)||{}).name||"Unassigned";
const initials=n=>n.split(/\s+/).map(x=>x[0]).slice(0,2).join("").toUpperCase();
const STATUSES=["todo","doing","review","done"];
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


function taskCard(t,approval){
 return `<div class="card task ${t.status}">
  <div class="row"><div class="grow"><div class="name">${esc(t.title)}</div>
  <div class="meta">${esc(workerName(t.worker))} · ${esc(t.dept)}</div></div>
  <span class="pill ${t.status}">${t.status}</span>${t.priority==="high"?'<span class="pill high">high</span>':""}</div>
  ${t.note?`<p class="meta" style="margin-top:8px">${esc(t.note)}</p>`:""}
  <div class="btnrow">
   ${approval?`<button class="btn small" data-approve="${t.id}">✓ Approve</button><button class="btn small danger" data-reject="${t.id}">Reject</button>`:""}
   ${STATUSES.filter(s=>s!==t.status).map(s=>`<button class="btn small ghost" data-move="${t.id}:${s}">${s}</button>`).join("")}
   <button class="btn small ghost" data-deltask="${t.id}">Delete</button>
  </div></div>`;
}
const views={
 dashboard(){
  const review=db.tasks.filter(t=>t.status==="review").length;
  const done=db.tasks.filter(t=>t.status==="done").length;
  return `<h1>Dashboard</h1><p class="sub">Boss vyson, CEO/Founder · Steve, Manager</p>
  <div class="stats">
   <div class="stat"><b>${db.workers.length}</b><span>Workers (Muses)</span></div>
   <div class="stat"><b>${db.tasks.filter(t=>t.status!=="done").length}</b><span>Open tasks</span></div>
   <div class="stat ${review?"alert":""}"><b>${review}</b><span>Waiting your approval</span></div>
   <div class="stat"><b>${done}</b><span>Done</span></div>
  </div>
  <h2>The Office</h2><div class="card"><div class="roomocc">${people().map(x=>personChip(x)).join("")}</div>
  <p class="meta" style="margin-top:8px">Boss in ${esc(roomById(db.personRoom.boss).name)} · Steve in ${esc(roomById(db.personRoom.w1).name)}</p>
  <div class="btnrow"><a class="btn small" href="#office">Enter the office</a><a class="btn small ghost" href="#room-meeting">Meeting Room</a></div></div>
  <h2>Needs approval</h2>${db.tasks.filter(t=>t.status==="review").map(t=>taskCard(t,true)).join("")||'<p class="empty">Nothing waiting. Clean desk, boss.</p>'}
  <h2>Team</h2>${db.workers.map(w=>`<div class="card row"><div class="avatar ${w.status==="training"?"trainee":""}">${initials(w.name)}</div>
   <div class="grow"><div class="name">${esc(w.name)}</div><div class="meta">${esc(w.role)} · ${esc(w.dept)}</div></div>
   <span class="pill">${esc(w.status)}</span></div>`).join("")}`;
 },
 workers(){
  return `<h1>Workers</h1><p class="sub">Every Muse: role, department, own Drive log — replaceable anytime.</p>
  ${db.workers.map(w=>`<div class="card"><div class="row"><div class="avatar ${w.status==="training"?"trainee":""}">${initials(w.name)}</div>
   <div class="grow"><div class="name">${esc(w.name)}</div><div class="meta">${esc(w.role)} · ${esc(w.dept)} · ${esc(w.status)}</div></div></div>
   ${w.note?`<p class="meta" style="margin-top:8px">${esc(w.note)}</p>`:""}
   <p class="meta" style="margin-top:6px">Drive log: ${w.drive?`<a href="${esc(w.drive)}" target="_blank" rel="noopener">open folder</a>`:"not set yet"}</p>
   <div class="btnrow"><button class="btn small ghost" data-setdrive="${w.id}">Set Drive link</button>
   ${w.id!=="w1"?`<button class="btn small ghost" data-delworker="${w.id}">Remove</button>`:""}</div></div>`).join("")}
  <h2>Employ a Muse</h2>
  <form class="card" id="addWorker">
   <label>Name</label><input name="name" required placeholder="e.g. Content Muse">
   <label>Role</label><input name="role" required placeholder="e.g. Content worker">
   <label>Department</label><select name="dept">${DEPTS.map(d=>`<option>${d}</option>`).join("")}</select>
   <label>Drive log link</label><input name="drive" placeholder="https://drive.google.com/...">
   <label>Note</label><textarea name="note" rows="2" placeholder="Duties, replaceable handover note"></textarea>
   <div class="btnrow"><button class="btn">Add worker</button></div></form>`;
 },
 tasks(){
  return `<h1>Tasks board</h1><p class="sub">Steve assigns, workers move tasks, CEO approves at review.</p>
  <form class="card" id="addTask">
   <label>Task</label><input name="title" required placeholder="What needs doing?">
   <label>Assign to</label><select name="worker">${db.workers.map(w=>`<option value="${w.id}">${esc(w.name)} — ${esc(w.role)}</option>`).join("")}</select>
   <label>Department</label><select name="dept">${DEPTS.map(d=>`<option>${d}</option>`).join("")}</select>
   <label>Priority</label><select name="priority"><option>normal</option><option>high</option></select>
   <label>Note</label><textarea name="note" rows="2"></textarea>
   <div class="btnrow"><button class="btn">Assign task</button></div></form>
  <div class="board">${STATUSES.map(s=>`<div class="col"><h3>${s} (${db.tasks.filter(t=>t.status===s).length})</h3>
   ${db.tasks.filter(t=>t.status===s).map(t=>taskCard(t,s==="review")).join("")||'<p class="empty">Empty</p>'}</div>`).join("")}</div>`;
 },
 approvals(){
  const list=db.tasks.filter(t=>t.status==="review");
  return `<h1>Approvals</h1><p class="sub">CEO desk — approve or reject finished work.</p>
  ${list.map(t=>taskCard(t,true)).join("")||'<p class="empty">Nothing waiting for approval.</p>'}`;
 },
 chat(){
  return `<h1>Chat room</h1><p class="sub">Announcements + team talk. All workers see this room.</p>
  ${db.messages.map(m=>`<div class="msg"><div class="avatar ${m.from.includes("CEO")?"ceoav":""}">${initials(m.from)}</div>
   <div class="bubble ${m.kind==="announce"?"announce":""}"><div class="meta"><b>${esc(m.from)}</b> · ${esc(m.at)}${m.kind==="announce"?" · announcement":""}</div>${esc(m.text)}</div></div>`).join("")}
  <form class="chatbar" id="sendMsg">
   <select name="from" style="width:auto"><option>Boss vyson (CEO)</option><option>Steve (Manager)</option>${db.workers.filter(w=>w.id!=="w1").map(w=>`<option>${esc(w.name)}</option>`).join("")}</select>
   <input name="text" required placeholder="Message the team...">
   <button class="btn">Send</button></form>
  <label style="font-size:13px;display:block;margin-top:10px"><input type="checkbox" id="announceChk" style="width:auto"> Post as announcement</label>`;
 },
 departments(){
  return `<h1>Departments</h1><p class="sub">Workers split by department. Steve manages across all.</p>
  <div class="deptgrid">${DEPTS.map(d=>{const ws=db.workers.filter(w=>w.dept===d),ts=db.tasks.filter(t=>t.dept===d&&t.status!=="done");
   return `<div class="card"><div class="name">${d}</div><div class="meta">${ws.length} worker${ws.length===1?"":"s"} · ${ts.length} open task${ts.length===1?"":"s"}</div>
   <div class="meta" style="margin-top:6px">${ws.map(w=>esc(w.name)).join(", ")||"—"}</div></div>`}).join("")}</div>`;
 },
 settings(){
  return `<h1>Settings</h1><p class="sub">Moodli Collectives · MVP, data saved on this device.</p>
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
  <div class="card"><div class="name">Data</div><p class="meta">${backend()?"Workers, tasks, chat, meetings and presence sync to Firebase ("+esc(MoodliSync.state)+"), with a local copy on this device.":"Workers, tasks and chat are stored in this browser (localStorage). Add Firebase config in config.js for the shared backend."}</p>
  <div class="btnrow"><button class="btn ghost" id="exportBtn">Export JSON</button><button class="btn danger" id="resetBtn">Reset demo data</button></div></div>`;
 }
};

/* ===== Virtual company office ===== */
const ROOMS=[
 {id:"ceo",name:"CEO Office",owner:"Boss vyson",dept:"Management",desc:"Boss vyson's office. Approvals, decisions, final word.",cls:"big"},
 {id:"steve",name:"Steve's Office",owner:"Steve · Manager",dept:"Management",desc:"Manager's office. Jobs assigned and workers handled from here.",cls:"big"},
 {id:"meeting",name:"Meeting Room",owner:"Everyone",dept:"Management",desc:"Schedule, agenda, notes and decisions.",cls:"wide"},
 {id:"trading",name:"Trading Floor",owner:"Trading Muse",dept:"Trading",desc:"Maven desk. Steve teaches trading first-hand here.",cls:""},
 {id:"store",name:"Store (XYZ) Room",owner:"xyzstreettools",dept:"Store (XYZ)",desc:"OTP, boosting, coins — daily earner operations.",cls:""},
 {id:"anoder",name:"Anoder Room",owner:"AnaCo",dept:"Wallet (Anoder)",desc:"Wallet + games. Launch prep lives here.",cls:""},
 {id:"startedfi",name:"Startedfi Room",owner:"Startedfi",dept:"Startedfi",desc:"Seller platform build room.",cls:""},
 {id:"lounge",name:"Lounge",owner:"Everyone",dept:"Content",desc:"Breaks, gist, recharge. No tasks chased here.",cls:""}
];
const roomById=id=>ROOMS.find(r=>r.id===id)||ROOMS[0];
const people=()=>[{id:"boss",name:"Boss vyson",role:"CEO / Founder"},...db.workers.map(w=>({id:w.id,name:w.name,role:w.role}))];
const personById=id=>people().find(x=>x.id===id)||{id,name:"Unknown",role:""};
const occupants=roomId=>people().filter(x=>db.personRoom[x.id]===roomId);
const roomTasks=room=>room.id==="ceo"?db.tasks.filter(t=>t.status==="review"):db.tasks.filter(t=>t.dept===room.dept&&t.status!=="done");
function presenceDot(id){const st=db.presence[id]||"away";return `<span class="dot ${st}" title="${st}"></span>`;}
function personChip(x){return `<span class="personchip"><span class="miniav ${x.id==="boss"?"ceoav":""}">${initials(x.name)}</span>${esc(x.name)}${presenceDot(x.id)}</span>`;}
function presenceControls(){
 return `<div class="card"><div class="name">Presence</div><p class="meta">Set status for Boss / Steve — shows on the floor plan.</p>
 ${["boss","w1"].map(id=>{const x=personById(id);return `<div class="row" style="margin-top:10px"><div class="grow">${personChip(x)} <span class="meta">${esc(db.presence[id]||"away")}</span></div>
 <div class="btnrow" style="margin:0">${["online","busy","away"].map(st=>`<button class="btn small ${db.presence[id]===st?"":"ghost"}" data-presence="${id}:${st}">${st}</button>`).join("")}</div></div>`}).join("")}</div>`;
}
views.office=function(){
 return `<h1>The Office</h1><p class="sub">Moodli Collectives HQ — tap a room to enter. For now it's you and me, boss.</p>
 <div class="floorplan">${ROOMS.map(r=>{const occ=occupants(r.id),ts=roomTasks(r);
  return `<a class="room ${r.cls}" href="#room-${r.id}">
   <span class="roomname">${esc(r.name)}</span><span class="roomowner">${esc(r.owner)}</span>
   <span class="roomocc">${occ.length?occ.map(personChip).join(""):'<span class="meta">Empty</span>'}</span>
   <span class="roomfoot">${ts.length} open task${ts.length===1?"":"s"} · Enter →</span></a>`}).join("")}</div>
 ${presenceControls()}
 <h2>Who is where</h2>${people().map(x=>`<div class="card row"><div class="avatar ${x.id==="boss"?"ceoav":""}">${initials(x.name)}</div>
  <div class="grow"><div class="name">${esc(x.name)}${presenceDot(x.id)}</div><div class="meta">${esc(x.role)} · ${esc(db.presence[x.id]||"away")}</div></div>
  <a class="pill" href="#room-${db.personRoom[x.id]||"lounge"}">${esc(roomById(db.personRoom[x.id]).name)}</a></div>`).join("")}`;
};
function meetingSection(){
 const live=db.meetings.find(m=>m.status==="live");
 return `<h2>Meetings</h2>
 ${live?`<div class="card announce"><div class="name">🔴 Live now: ${esc(live.title)}</div><div class="meta">${esc(live.attendees)}</div></div>`:""}
 ${db.meetings.map(m=>`<div class="card">
  <div class="row"><div class="grow"><div class="name">${esc(m.title)}</div>
  <div class="meta">${m.when?esc(m.when.replace("T"," "))+" · ":""}${esc(m.attendees)}</div></div>
  <span class="pill ${m.status==="live"?"review":m.status==="ended"?"done":"doing"}">${m.status}</span></div>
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
 return `<p class="meta"><a href="#office">← Floor plan</a></p>
 <h1>${esc(r.name)}</h1><p class="sub">${esc(r.desc)}</p>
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
 ${msgs.map(m=>`<div class="msg"><div class="avatar ${m.from.includes("CEO")||m.from.includes("Boss")?"ceoav":""}">${initials(m.from)}</div>
  <div class="bubble"><div class="meta"><b>${esc(m.from)}</b> · ${esc(m.at)}</div>${esc(m.text)}</div></div>`).join("")||'<p class="empty">No messages in this room yet.</p>'}
 <form class="chatbar roomChat" data-room="${r.id}">
  <select name="from" style="width:auto"><option>Boss vyson (CEO)</option><option>Steve (Manager)</option>${db.workers.filter(w=>w.id!=="w1").map(w=>`<option>${esc(w.name)}</option>`).join("")}</select>
  <input name="text" required placeholder="Message this room...">
  <button class="btn">Send</button></form>`;
};

const brand=(variant)=>variant==="green"
 ?`<img class="brandlogo" src="logo.png" alt="Moodli Financial Foundation"><span class="brandsub">COLLECTIVES</span>`
 :`<img class="brandlogo" src="logo-white.png" alt="Moodli Financial Foundation"><span class="brandsub">COLLECTIVES</span>`;
function publicShell(inner){
 return `<header class="topbar pubtop">
   <a class="brand" href="#home">${brand()}</a>
   <nav class="pubnav"><a href="#home">Home</a><a href="#companies">Companies</a><a href="#about">About</a><a href="#contact">Contact</a></nav>
   ${loggedIn()?'<a class="btn small light" href="#dashboard">Dashboard</a>':'<a class="btn small light" href="#login">Login</a>'}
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
 return `<header class="topbar">
  <button id="menuBtn" class="iconbtn" aria-label="Menu">☰</button>
  <div class="brand">${brand()}</div>
  <div class="ceo"><span>CEO</span><strong>Boss vyson</strong></div>
  <button class="btn small light" data-logout>Log out</button>
 </header>
 <nav id="drawer" class="drawer">
  <div class="brand drawerbrand">${brand("green")}</div>
  <p class="navlabel">MAIN</p>
  <a href="#dashboard" data-view="dashboard">Dashboard</a>
  <a href="#office" data-view="office">The Office</a>
  <a href="#room-meeting" data-view="room-meeting">Meeting Room</a>
  <a href="#workers" data-view="workers">Workers</a>
  <a href="#tasks" data-view="tasks">Tasks board</a>
  <a href="#approvals" data-view="approvals">Approvals <b id="apprBadge" class="badge"></b></a>
  <a href="#chat" data-view="chat">Chat room</a>
  <p class="navlabel">ORGANISATION</p>
  <a href="#departments" data-view="departments">Departments</a>
  <a href="#settings" data-view="settings">Settings</a>
  <a href="#home">View public site</a>
  <a href="#" data-logout>Log out</a>
  <div class="drawerfoot">Steve · Manager<br><small>Reports to Boss vyson, CEO</small></div>
 </nav>
 <div id="scrim" class="scrim"></div>
 <main id="app"></main>
 <nav class="bottomnav">
  <a href="#dashboard" data-view="dashboard">Home</a>
  <a href="#workers" data-view="workers">Workers</a>
  <a href="#tasks" data-view="tasks">Tasks</a>
  <a href="#approvals" data-view="approvals">Approve</a>
  <a href="#office" data-view="office">Office</a>
 </nav>`;
}
const INNER_VIEWS=["dashboard","office","workers","tasks","approvals","chat","departments","settings"];
function render(){
 const view=(location.hash.replace("#","")||"home").split("?")[0];
 const root=$("#root");
 if(view==="login"&&!loggedIn()){root.innerHTML=loginPage();bind();window.scrollTo(0,0);return;}
 const isRoom=view.startsWith("room-")&&ROOMS.some(r=>r.id===view.slice(5));
 if(!INNER_VIEWS.includes(view)&&!isRoom){root.innerHTML=homePage();bind();const sec=document.getElementById(view);if(sec)sec.scrollIntoView();else window.scrollTo(0,0);return;}
 if(!loggedIn()){location.hash="#login";return;} // inner pages never render logged out
 root.innerHTML=innerShell(view);
 $("#app").innerHTML=isRoom?views.room(view.slice(5)):(views[view]||views.dashboard)();
 document.querySelectorAll("[data-view]").forEach(a=>a.classList.toggle("active",a.dataset.view===view));
 const n=db.tasks.filter(t=>t.status==="review").length;
 $("#apprBadge").textContent=n||"";
 const mb=$("#menuBtn");if(mb)mb.onclick=()=>{$("#drawer").classList.add("open");$("#scrim").classList.add("show");};
 const sc=$("#scrim");if(sc)sc.onclick=()=>{$("#drawer").classList.remove("open");sc.classList.remove("show");};
 window.scrollTo(0,0);
 bind();
}
function bind(){
 const lf=$("#loginForm");if(lf)lf.onsubmit=async e=>{e.preventDefault();
  const f=new FormData(lf);
  if(backend()){
   try{await MoodliSync.signIn(String(f.get("email")).trim(),String(f.get("password")));
    const pulled=await MoodliSync.pull(db);localStorage.setItem(KEY,JSON.stringify(db));
    if(!pulled)await MoodliSync.push(db); // first login seeds backend from local data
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
 const aw=$("#addWorker");if(aw)aw.onsubmit=e=>{e.preventDefault();const f=new FormData(aw);
  db.workers.push({id:uid(),name:f.get("name"),role:f.get("role"),dept:f.get("dept"),status:"active",drive:f.get("drive"),note:f.get("note")});save();render();};
 const at=$("#addTask");if(at)at.onsubmit=e=>{e.preventDefault();const f=new FormData(at);
  db.tasks.unshift({id:uid(),title:f.get("title"),worker:f.get("worker"),dept:f.get("dept"),status:"todo",priority:f.get("priority"),note:f.get("note")});save();render();};
 const sm=$("#sendMsg");if(sm)sm.onsubmit=e=>{e.preventDefault();const f=new FormData(sm);
  db.messages.push({id:uid(),from:f.get("from"),text:f.get("text"),kind:$("#announceChk").checked?"announce":"chat",at:new Date().toLocaleDateString("en-GB",{day:"numeric",month:"short"})});save();render();};
 const rb=$("#resetBtn");if(rb)rb.onclick=()=>{if(confirm("Reset to seed data?")){db=structuredClone(seed);save();render();}};
 const eb=$("#exportBtn");if(eb)eb.onclick=()=>{const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([JSON.stringify(db,null,2)],{type:"application/json"}));a.download="moodli-collectives.json";a.click();};
}
document.addEventListener("click",e=>{
 const t=e.target;
 if(t.closest("[data-logout]")){e.preventDefault();logout();return;}
 if(t.dataset.move){const[id,s]=t.dataset.move.split(":");db.tasks.find(x=>x.id===id).status=s;save();render();}
 else if(t.dataset.approve){db.tasks.find(x=>x.id===t.dataset.approve).status="done";db.approvals.push({id:uid(),task_id:t.dataset.approve,decision:"approved",note:"",decided_by:"Boss vyson (CEO)"});save();render();}
 else if(t.dataset.reject){const x=db.tasks.find(x=>x.id===t.dataset.reject);x.status="doing";x.note=(x.note?x.note+" ":"")+"[Rejected by CEO — redo]";db.approvals.push({id:uid(),task_id:x.id,decision:"rejected",note:"",decided_by:"Boss vyson (CEO)"});save();render();}
 else if(t.dataset.deltask){if(confirm("Delete task?")){db.tasks=db.tasks.filter(x=>x.id!==t.dataset.deltask);save();render();}}
 else if(t.dataset.delworker){if(confirm("Remove worker?")){db.workers=db.workers.filter(x=>x.id!==t.dataset.delworker);save();render();}}
 else if(t.dataset.setdrive){const w=db.workers.find(x=>x.id===t.dataset.setdrive);const v=prompt("Drive log folder link for "+w.name,w.drive||"");if(v!==null){w.drive=v.trim();save();render();}}
});

/* office interactions */
document.addEventListener("click",e=>{
 const t=e.target;
 if(t.dataset.presence){const[id,st]=t.dataset.presence.split(":");db.presence[id]=st;save();render();}
 else if(t.dataset.startmeeting){const m=db.meetings.find(x=>x.id===t.dataset.startmeeting);m.status="live";db.personRoom.boss="meeting";db.personRoom.w1="meeting";db.presence.boss="busy";db.presence.w1="busy";save();render();}
 else if(t.dataset.endmeeting){const m=db.meetings.find(x=>x.id===t.dataset.endmeeting);m.status="ended";db.presence.boss="online";db.presence.w1="online";save();render();}
 else if(t.dataset.delmeeting){if(confirm("Delete meeting?")){db.meetings=db.meetings.filter(x=>x.id!==t.dataset.delmeeting);save();render();}}
});
document.addEventListener("submit",e=>{
 const f=e.target;
 if(f.id==="joinRoom"){e.preventDefault();db.personRoom[new FormData(f).get("person")]=f.dataset.room;save();render();}
 else if(f.classList.contains("roomChat")){e.preventDefault();const d=new FormData(f),room=f.dataset.room;
  db.roomMessages[room]=db.roomMessages[room]||[];
  db.roomMessages[room].push({id:uid(),from:d.get("from"),text:d.get("text"),at:new Date().toLocaleDateString("en-GB",{day:"numeric",month:"short"})});save();render();}
 else if(f.id==="addMeeting"){e.preventDefault();const d=new FormData(f);
  db.meetings.unshift({id:uid(),title:d.get("title"),when:d.get("when"),attendees:d.get("attendees"),
   agenda:String(d.get("agenda")||"").split("\n").map(x=>x.trim()).filter(Boolean),status:"scheduled",notes:"",decisions:""});save();render();}
 else if(f.classList.contains("meetingNotes")){e.preventDefault();const d=new FormData(f),m=db.meetings.find(x=>x.id===f.dataset.meeting);
  m.notes=d.get("notes");m.decisions=d.get("decisions");save();render();alert("Meeting notes saved.");}
});
addEventListener("hashchange",render);
render();
if(backend()&&MoodliSync.signedIn()){(async()=>{try{
  if(await MoodliSync.pull(db)){localStorage.setItem(KEY,JSON.stringify(db));render();}
  else await MoodliSync.push(db);
 }catch(e){console.warn("Moodli initial sync:",e);}})();}
