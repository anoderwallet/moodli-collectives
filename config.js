window.MOODLI_FIREBASE={apiKey:"AIzaSyBaUMpeYIE7SXrejqUWkNI8NHaAPWS2z4Y",authDomain:"moodli-collectives.firebaseapp.com",projectId:"moodli-collectives",ceoUid:"2sHgoiD87UNE7xBijGjHDkqNk1z1",
 /* Staff allowlist, keyed by Firebase Auth UID.
    Staff log in with name + unique passcode (Boss's decision). Behind
    the scenes each worker is a Firebase Auth account on an internal
    email below, and that account's password IS their passcode.
    TODO before deploy: create those 4 Firebase Auth users, then
    replace each TODO_FIREBASE_UID_* key with that worker's real
    Firebase UID. Until replaced, these entries match nobody and staff
    sign-in fails closed. Passcodes are NEVER stored here or anywhere
    in the repo/zip — each worker is sent only their own code. */
 staffAllowlist:{
  "CFLWcAGf5ZZAQYyqqDwtmLFjKdq1":{email:"darling@moodli-collectives.local",workerId:"w-darling",name:"Darling",role:"Creative Production Lead",sender:"Darling (Creative Production Lead)"},
  "4530GDFz43OetbHL7d1Crpg5Mqq1":{email:"david@moodli-collectives.local",workerId:"w-david",name:"David",role:"Dev",sender:"David (Dev)"},
  "b3T0T2z31vcfhWrAg14V7bT0TiX2":{email:"king@moodli-collectives.local",workerId:"w-king",name:"King",role:"Operations & Research",sender:"King (Operations & Research)"},
  "QpSMP4Qovwd1HOJgKZtlbIOPseb2":{email:"maria@moodli-collectives.local",workerId:"w-maria",name:"Maria",role:"Tracker & Coordination Lead",sender:"Maria (Tracker & Coordination Lead)"}
 }
};
