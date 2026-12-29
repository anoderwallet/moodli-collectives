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
const save=()=>localStorage.setItem(KEY,JSON.stringify(db));
const $=s=>document.querySelector(s);
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,6);
const workerName=id=>(db.workers.find(w=>w.id===id)||{}).name||"Unassigned";
const initials=n=>n.split(/\s+/).map(x=>x[0]).slice(0,2).join("").toUpperCase();
const STATUSES=["todo","doing","review","done"];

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
  <div class="card"><div class="name">Data</div><p class="meta">Workers, tasks and chat are stored in this browser (localStorage). Next step: shared backend so every Muse connects live.</p>
  <div class="btnrow"><button class="btn ghost" id="exportBtn">Export JSON</button><button class="btn danger" id="resetBtn">Reset demo data</button></div></div>`;
 }
};
function render(){
 const view=(location.hash.replace("#","")||"dashboard");
 const fn=views[view]||views.dashboard;
 $("#app").innerHTML=fn();
 document.querySelectorAll("[data-view]").forEach(a=>a.classList.toggle("active",a.dataset.view===view));
 const n=db.tasks.filter(t=>t.status==="review").length;
 $("#apprBadge").textContent=n||"";
 $("#drawer").classList.remove("open");$("#scrim").classList.remove("show");
 window.scrollTo(0,0);
 bind();
}
function bind(){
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
 if(t.dataset.move){const[id,s]=t.dataset.move.split(":");db.tasks.find(x=>x.id===id).status=s;save();render();}
 else if(t.dataset.approve){db.tasks.find(x=>x.id===t.dataset.approve).status="done";save();render();}
 else if(t.dataset.reject){const x=db.tasks.find(x=>x.id===t.dataset.reject);x.status="doing";x.note=(x.note?x.note+" ":"")+"[Rejected by CEO — redo]";save();render();}
 else if(t.dataset.deltask){if(confirm("Delete task?")){db.tasks=db.tasks.filter(x=>x.id!==t.dataset.deltask);save();render();}}
 else if(t.dataset.delworker){if(confirm("Remove worker?")){db.workers=db.workers.filter(x=>x.id!==t.dataset.delworker);save();render();}}
 else if(t.dataset.setdrive){const w=db.workers.find(x=>x.id===t.dataset.setdrive);const v=prompt("Drive log folder link for "+w.name,w.drive||"");if(v!==null){w.drive=v.trim();save();render();}}
});
$("#menuBtn").onclick=()=>{$("#drawer").classList.add("open");$("#scrim").classList.add("show");};
$("#scrim").onclick=()=>{$("#drawer").classList.remove("open");$("#scrim").classList.remove("show");};
addEventListener("hashchange",render);
render();
