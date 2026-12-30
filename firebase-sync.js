"use strict";
/* Moodli Collectives — Firebase sync layer (no SDK dependency, plain REST fetch).
   Active only when window.MOODLI_FIREBASE has apiKey + projectId (config.js).
   Auth: Firebase Auth email+password via Identity Toolkit REST.
   Data: Cloud Firestore REST, one collection per table:
   workers, tasks, approvals, messages, meetings, presence.
   Security lives in firestore.rules: the CEO uid has full access;
   allowlisted staff uids (config.js staffAllowlist) may read company
   data and make only targeted writes (own chat messages, own presence,
   own task status). The public apiKey alone grants nothing. */
(function(){
 const cfg=window.MOODLI_FIREBASE||{};
 const configured=!!(cfg.apiKey&&cfg.projectId);
 const SKEY="moodli-firebase-session";
 const COLLECTIONS=["workers","tasks","approvals","messages","meetings","presence"];
 let session=null;
 try{session=JSON.parse(localStorage.getItem(SKEY))}catch(e){}
 let state=configured?"configured":"local-only";

 /* Identity: CEO is full admin. Staff are accepted only when their
    Firebase uid is in cfg.staffAllowlist AND the account email matches
    the allowlisted internal email. Placeholder TODO entries match no real uid,
    so staff access fails closed until real uid/email pairs are filled
    in. Identity is always recomputed from config, never trusted from
    stored session fields. */
 function identityFor(uid,email){
   if(!uid)return null;
   if(cfg.ceoUid&&uid===cfg.ceoUid)
     return {uid,email:email||"",role:"ceo",workerId:"boss",
       name:"Boss vyson",jobRole:"CEO / Founder",sender:"Boss vyson (CEO)"};
   const entry=(cfg.staffAllowlist||{})[uid];
   if(!entry||!entry.workerId||!entry.email)return null;
   if(!email||String(email).trim().toLowerCase()!==
      String(entry.email).trim().toLowerCase())return null;
   return {uid,email,role:"staff",workerId:entry.workerId,
     name:entry.name||"",jobRole:entry.role||"",
     sender:entry.sender||entry.name||""};
 }
 const identity=()=>session?identityFor(session.uid,session.email):null;
 const isCeo=()=>{const i=identity();return !!i&&i.role==="ceo";};
 const isStaff=()=>{const i=identity();return !!i&&i.role==="staff";};
 let pushTimer=null,pushing=false,pushQueued=false;

 const docsBase=()=>"https://firestore.googleapis.com/v1/projects/"+
   encodeURIComponent(cfg.projectId)+"/databases/(default)/documents";

 async function reqJson(url,opts){
   const r=await fetch(url,opts||{});
   const text=await r.text();
   let data=null;try{data=text?JSON.parse(text):null}catch(e){data=text}
   if(!r.ok){
     const msg=(data&&data.error&&(data.error.message||data.error.status))||
       (data&&data.message)||("HTTP "+r.status);
     throw new Error(friendly(msg));
   }
   return data;
 }
 function friendly(msg){
   if(/INVALID_LOGIN_CREDENTIALS|INVALID_PASSWORD|EMAIL_NOT_FOUND/.test(msg))
     return "Wrong email or password.";
   if(/USER_DISABLED/.test(msg))return "This account is disabled.";
   if(/TOO_MANY_ATTEMPTS/.test(msg))return "Too many attempts — wait a bit and retry.";
   if(/PERMISSION_DENIED/.test(msg))
     return "Firestore denied access — check firestore.rules allowlist.";
   return msg;
 }
 function storeSession(s){
   session=s;
   if(s)localStorage.setItem(SKEY,JSON.stringify(s));
   else localStorage.removeItem(SKEY);
 }
 async function signIn(email,password){
   const d=await reqJson(
     "https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key="+
     encodeURIComponent(cfg.apiKey),
     {method:"POST",headers:{"Content-Type":"application/json"},
      body:JSON.stringify({email,password,returnSecureToken:true})});
   const idn=identityFor(d.localId,d.email||email);
   if(!idn||!d.idToken||!d.refreshToken)
     throw new Error("Access denied."); // fail closed, no detail
   storeSession({id_token:d.idToken,refresh_token:d.refreshToken,uid:d.localId,
     expires_at:Date.now()+((parseInt(d.expiresIn,10)||3600)*1000),
     email:d.email||email,role:idn.role,workerId:idn.workerId,
     name:idn.name,jobRole:idn.jobRole,sender:idn.sender});
   state="signed-in";
   return session;
 }
 async function sendPasswordReset(email){
   try{
     return await reqJson(
       "https://identitytoolkit.googleapis.com/v1/accounts:sendOobCode?key="+
       encodeURIComponent(cfg.apiKey),
       {method:"POST",headers:{"Content-Type":"application/json"},
        body:JSON.stringify({requestType:"PASSWORD_RESET",email})});
   }catch(e){
     if(/Wrong email or password/.test(e.message))
       throw new Error("No account found for that email.");
     if(/INVALID_EMAIL/.test(e.message))
       throw new Error("Enter a valid email address.");
     throw e;
   }
 }
 async function refresh(){
   if(!session||!session.refresh_token)return false;
   try{
     const body=new URLSearchParams({grant_type:"refresh_token",
       refresh_token:session.refresh_token});
     const d=await reqJson(
       "https://securetoken.googleapis.com/v1/token?key="+
       encodeURIComponent(cfg.apiKey),
       {method:"POST",headers:{"Content-Type":"application/x-www-form-urlencoded"},
        body:body.toString()});
     const uid=d.user_id||session.uid;
     const idn=identityFor(uid,session.email);
     if(!idn||uid!==session.uid)
       {storeSession(null);state="signed-out";return false;}
     storeSession({id_token:d.id_token,refresh_token:d.refresh_token,
       uid,
       expires_at:Date.now()+((parseInt(d.expires_in,10)||3600)*1000),
       email:session.email,role:idn.role,workerId:idn.workerId,
       name:idn.name,jobRole:idn.jobRole,sender:idn.sender});
     return true;
   }catch(e){storeSession(null);state="signed-out";return false;}
 }
 async function ensureFresh(){
   if(!session)return false;
   if(session.expires_at-Date.now()>60000)return true;
   return refresh();
 }
 async function signOut(){storeSession(null);state="signed-out";}

 /* Firestore typed-value encode/decode */
 function encode(v){
   if(v===null||v===undefined)return {nullValue:null};
   if(typeof v==="string")return {stringValue:v};
   if(typeof v==="boolean")return {booleanValue:v};
   if(typeof v==="number")
     return Number.isInteger(v)?{integerValue:String(v)}:{doubleValue:v};
   if(Array.isArray(v))return {arrayValue:{values:v.map(encode)}};
   if(typeof v==="object"){
     const fields={};
     for(const k of Object.keys(v))if(v[k]!==undefined)fields[k]=encode(v[k]);
     return {mapValue:{fields}};
   }
   return {stringValue:String(v)};
 }
 function decode(v){
   if(!v||typeof v!=="object")return null;
   if("stringValue"in v)return v.stringValue;
   if("booleanValue"in v)return v.booleanValue;
   if("integerValue"in v)return parseInt(v.integerValue,10);
   if("doubleValue"in v)return v.doubleValue;
   if("nullValue"in v)return null;
   if("arrayValue"in v)return (v.arrayValue.values||[]).map(decode);
   if("mapValue"in v){
     const o={};const f=v.mapValue.fields||{};
     for(const k of Object.keys(f))o[k]=decode(f[k]);
     return o;
   }
   if("timestampValue"in v)return v.timestampValue;
   return null;
 }
 const encodeFields=row=>{
   const fields={};
   for(const k of Object.keys(row))if(row[k]!==undefined)fields[k]=encode(row[k]);
   return fields;
 };
 const decodeDoc=doc=>{
   const o={};const f=doc.fields||{};
   for(const k of Object.keys(f))o[k]=decode(f[k]);
   o._docId=String(doc.name||"").split("/").pop();
   return o;
 };

 const authHeaders=()=>({Authorization:"Bearer "+session.id_token,
   "Content-Type":"application/json"});
 async function listCollection(name){
   const out=[];let pageToken="";
   do{
     const url=docsBase()+"/"+name+"?pageSize=1000"+
       (pageToken?"&pageToken="+encodeURIComponent(pageToken):"");
     const d=await reqJson(url,{headers:authHeaders()});
     (d.documents||[]).forEach(doc=>out.push(decodeDoc(doc)));
     pageToken=d.nextPageToken||"";
   }while(pageToken);
   return out;
 }
 async function putDoc(name,id,row){
   await reqJson(docsBase()+"/"+name+"/"+encodeURIComponent(id),
     {method:"PATCH",headers:authHeaders(),
      body:JSON.stringify({fields:encodeFields(row)})});
 }
 async function deleteDoc(name,id){
   await reqJson(docsBase()+"/"+name+"/"+encodeURIComponent(id),
     {method:"DELETE",headers:authHeaders()});
 }

 /* db <-> rows mapping (same shape as before) */
 const rows={
  workers:db=>db.workers.map(w=>({id:w.id,name:w.name,role:w.role,dept:w.dept,status:w.status,conn:w.conn||(w.id==="w1"?"active":"pending"),drive:w.drive||"",note:w.note||"",avatar:w.avatar||""})),
  tasks:db=>db.tasks.map(t=>({id:t.id,title:t.title,worker:t.worker,dept:t.dept,status:t.status,priority:t.priority,note:t.note||""})),
  approvals:db=>(db.approvals||[]).map(a=>({id:a.id,task_id:a.task_id,decision:a.decision,note:a.note||"",decided_by:a.decided_by||""})),
  messages:db=>[
    ...db.messages.map(m=>({id:m.id,room:"chat",sender:m.from,kind:m.kind||"chat",text:m.text,at_label:m.at||""})),
    ...Object.entries(db.roomMessages||{}).flatMap(([room,ms])=>ms.map(m=>({id:m.id,room,sender:m.from,kind:"chat",text:m.text,at_label:m.at||""}))),
    ...Object.entries(db.workerChats||{}).flatMap(([wid,ms])=>ms.map(m=>({id:m.id,room:"worker:"+wid,sender:m.from,kind:"chat",text:m.text,at_label:m.at||""})))
  ],
  meetings:db=>db.meetings.map(m=>({id:m.id,title:m.title,when_at:m.when||"",attendees:m.attendees||"",agenda:m.agenda||[],status:m.status,notes:m.notes||"",decisions:m.decisions||""})),
  presence:db=>[...new Set([...Object.keys(db.presence||{}),...Object.keys(db.personRoom||{})])]
    .map(id=>({person_id:id,status:(db.presence||{})[id]||"away",room:(db.personRoom||{})[id]||"lounge"}))
 };
 const docId=(name,row)=>name==="presence"?row.person_id:row.id;
 const strip=r=>{const o=Object.assign({},r);delete o._docId;return o;};

 async function pull(db){
   if(!configured||!session||!identity()||!(await ensureFresh()))return false;
   const [workers,tasks,approvals,messages,meetings,presence]=
     await Promise.all(COLLECTIONS.map(listCollection));
   if(!workers.length&&!tasks.length)return "empty"; // CEO caller seeds it; staff caller waits, never seeds
   db.workers=workers.map(strip);db.tasks=tasks.map(strip);
   db.approvals=approvals.map(strip);
   db.meetings=meetings.map(m=>({...strip(m),when:m.when_at}));
   db.messages=messages.filter(m=>m.room==="chat")
     .map(m=>({id:m.id,from:m.sender,kind:m.kind,text:m.text,at:m.at_label}));
   db.roomMessages={};db.workerChats={};
   messages.filter(m=>m.room!=="chat").forEach(m=>{
     const msg={id:m.id,from:m.sender,text:m.text,at:m.at_label};
     if(String(m.room).startsWith("worker:"))
       (db.workerChats[m.room.slice(7)]=db.workerChats[m.room.slice(7)]||[]).push(msg);
     else (db.roomMessages[m.room]=db.roomMessages[m.room]||[]).push(msg);});
   db.presence={};db.personRoom={};
   presence.forEach(p=>{db.presence[p.person_id]=p.status;
     db.personRoom[p.person_id]=p.room;});
   state="synced "+new Date().toLocaleTimeString();
   return true;
 }
 async function push(db){
   if(!configured||!session||!isCeo())return; // full push/prune is CEO-only; staff never call this
   if(pushing){pushQueued=true;return;}
   pushing=true;
   try{
     if(!(await ensureFresh()))return;
     for(const name of COLLECTIONS){
       const r=rows[name](db);
       for(const row of r)await putDoc(name,docId(name,row),row);
       // prune docs removed locally
       const keep=new Set(r.map(row=>String(docId(name,row))));
       const existing=await listCollection(name);
       for(const doc of existing)
         if(!keep.has(String(doc._docId)))await deleteDoc(name,doc._docId);
     }
     state="synced "+new Date().toLocaleTimeString();
   }catch(e){state="sync error: "+e.message;console.warn("Moodli sync:",e);}
   finally{pushing=false;if(pushQueued){pushQueued=false;push(db);}}
 }
 function queuePush(db){
   if(!configured||!session||!isCeo())return; // staff local saves never queue a full push
   clearTimeout(pushTimer);pushTimer=setTimeout(()=>push(db),600);
 }

 /* Targeted staff writes. Each is a single-document write that
    firestore.rules independently restricts to the signed-in staff
    member. Staff have no full-push, prune or seed path. */
 async function createMessage(msg){
   const idn=identity();
   if(!configured||!session||!idn||!(await ensureFresh()))
     throw new Error("Access denied.");
   const room=String(msg.room||"");
   if(!/^(chat|meeting|ceo|steve|trading|store|anoder|startedfi|lounge|worker:[A-Za-z0-9_-]+)$/.test(room))
     throw new Error("Access denied.");
   const row={id:String(msg.id),room,sender:idn.sender,kind:"chat",
     text:String(msg.text||"").slice(0,4000),at_label:String(msg.at_label||"")};
   if(!row.id||!row.text)throw new Error("Access denied.");
   await reqJson(docsBase()+"/messages?documentId="+encodeURIComponent(row.id),
     {method:"POST",headers:authHeaders(),
      body:JSON.stringify({fields:encodeFields(row)})});
   return row;
 }
 async function updateOwnPresence(status,room){
   const idn=identity();
   if(!configured||!session||!idn||idn.role!=="staff"||!(await ensureFresh()))
     throw new Error("Access denied.");
   if(!["online","busy","away"].includes(status))throw new Error("Access denied.");
   if(!["ceo","steve","meeting","trading","store","anoder","startedfi","lounge"].includes(room))
     throw new Error("Access denied.");
   await putDoc("presence",idn.workerId,
     {person_id:idn.workerId,status,room});
 }
 async function updateOwnTaskStatus(taskId,status){
   const idn=identity();
   if(!configured||!session||!idn||idn.role!=="staff"||!(await ensureFresh()))
     throw new Error("Access denied.");
   if(!["doing","review"].includes(status))throw new Error("Access denied.");
   /* updateMask limits the write to the status field only; rules also
      require the task to be assigned to this worker and the transition
      to be todo->doing or doing->review. */
   await reqJson(docsBase()+"/tasks/"+encodeURIComponent(taskId)+
     "?updateMask.fieldPaths=status",
     {method:"PATCH",headers:authHeaders(),
      body:JSON.stringify({fields:encodeFields({status})})});
 }

 window.MoodliSync={
   configured,
   get state(){return state},
   get email(){return session?session.email:null},
   get uid(){return session?session.uid:null},
   signedIn:()=>!!session&&!!identity()&&!!session.refresh_token,
   get identity(){return identity()},
   isCeo,isStaff,
   signIn,sendPasswordReset,signOut,ensureFresh,pull,push,queuePush,
   createMessage,updateOwnPresence,updateOwnTaskStatus,
   _encode:encode,_decode:decode // exposed for validation tests
 };
})();
