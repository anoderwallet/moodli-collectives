# Moodli Collectives — public homepage + inner company MVP
CEO/Founder: VYS group · Manager: Steve
Static app (no build step), deploy folder to Vercel as-is.

**Public (anyone):** homepage about Moodli Collectives (the one company) and its businesses AnaCo / xyzstreettools / Startedfi, what we do, contact footer, Login button.
**Inner (CEO login only):** simple 5-tab bottom navigation — Home / Office / Workers / Tasks / Approvals (chat, departments, settings under Home → More; no drawer), plain labels (To do / In progress / Needs approval / Done), one main action per screen. Workers (only real Muses — Steve seeded; add a real Muse by name/role/department, pending invite until their owner accepts Steve's Muse Network invite, then mark connected; Steve bridges tasks/chat/approvals, per-worker chat room, no fake replies), tasks board (todo/doing/review/done), CEO approvals, chat/announcements, departments, settings export/reset, logout. Logged-out visitors never see inner pages.

**Default demo PIN: 2027** — change it in Settings → CEO login after first login.
Honest limit: login is client-side MVP (PIN salted+hashed in localStorage, session in sessionStorage, data in localStorage on one device). It gates the UI, it is not real security — that needs the shared backend (Firebase) with server auth, which is also how Muses will connect live.

**Virtual office (inner, behind login):** floor plan with 8 rooms — CEO Office (VYS group), Steve's Office (Manager), Meeting Room, Trading Floor, Store (XYZ) Room, Anoder Room, Startedfi Room, Lounge. Each room shows occupants (avatar initials + presence dot), room chat, and linked tasks (CEO Office shows approvals queue). Presence online/busy/away toggle for CEO + Steve; anyone can be moved into a room ("Join this room"). Meeting Room: schedule meetings with agenda items, start/end (moves CEO + Steve in, sets busy), notes + decisions saved. Dashboard links into the office. Office state persists in localStorage and migrates older saved data.

## Branding
Agreed Moodli identity: `logo.png` (green wordmark, transparent), `logo-white.png` (for green bars), `icon.png`/`icon-white.png` (second-o mark), `favicon.png`, `apple-touch-icon.png`, PWA `icon-192.png`/`icon-512.png` (white second-o on brand green #01694f).

## Firebase backend (optional, recommended)

Without config the app runs localStorage-only with the PIN gate. To switch
to real CEO email+password auth + shared data (free Spark plan):

1. Create a Firebase project (console.firebase.google.com, free Spark plan;
   Analytics optional/off).
2. Build → Authentication → Get started → Sign-in method: enable
   **Email/Password**. Do NOT enable public sign-up flows in the app —
   there is no sign-up UI; accounts are created by hand only.
3. Authentication → Users → Add user: CEO email + strong password.
   Copy the user's **UID**.
4. Build → Firestore Database → Create database (production mode, pick a
   region). Then Firestore → Rules: paste `firestore.rules`, replace
   `CEO_UID` with the UID from step 3, Publish.
5. Project settings → General → Your apps → Add app → Web (`</>`):
   copy `apiKey`, `authDomain`, `projectId` into `config.js`
   (`window.MOODLI_FIREBASE`), and set `ceoUid` to the same UID.
   Never put a service-account/Admin key in config.js.
6. Redeploy. Login page now asks email+password; first login seeds
   Firestore from local data, after that every change syncs to Firestore
   collections workers/tasks/approvals/messages/meetings/presence
   (local copy kept as cache/fallback). Public homepage stays public.

Security note: the apiKey in config.js is a public project identifier and
is safe only because firestore.rules allows read/write to the CEO uid
alone. Keep it that way — never add a catch-all `allow read, write: if true`.

**3D/2D company office:** Office, room and worker pages have a persistent 3D office / 2D mode toggle. Every person and planned seat has a desk and nameplate: VYS group (gold CEO/Founder board), Steve (Manager), Darling (Creative Production Lead), all current workers, extra company-room workers, and vacancies across Dev (2), Trading (2), Support/Sales (1), Sales/Content (2), Tracker/Data (1). Voice Talk/Listen controls are available for the whole office, every room and every worker; browser speech recognition writes spoken messages into the relevant chat for Steve to bridge, and speech synthesis reads recent messages aloud. Microphone permission is required and recognition support varies by browser (Chrome/Android recommended); it is voice-to-chat, not a live call.
