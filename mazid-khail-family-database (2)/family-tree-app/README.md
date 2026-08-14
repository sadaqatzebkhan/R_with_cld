# Mazid Khail — Family Database & Interactive Family Tree

A private family database and interactive family tree, seeded from the source PDF
*"The Great History of Mazid Khail with Sadaqat Zeb Khan."* Anyone with the link can
browse; only the administrator can edit.

---

## A. Architecture overview

```
Browser (public pages)  ─┐
Browser (admin pages)   ─┼──► HTTP (fetch) ──► server.js ──► lib/store.js ──► data/db.json
                          │                        │
                          │                        ├──► lib/tree.js   (derives the tree on every request)
                          │                        ├──► lib/auth.js   (PBKDF2 + session tokens)
                          │                        └──► lib/csv.js    (import/export)
```

* **Server**: a single Node.js process (`server.js`) using only Node's built-in
  `http`, `fs`, and `crypto` modules — **no `npm install` required, no build step**.
  It serves the static frontend from `public/` and a JSON API under `/api/*`.
* **Frontend**: plain HTML/CSS/JS (`public/`), no framework or bundler. Every page
  loads instantly and works with just a browser.
* **Data layer**: `lib/store.js` is a small repository module — every read/write
  goes through it, never through raw `fs` calls in route handlers. This is the
  seam you'd replace to move to a real database (see §K below).
* **Tree generation**: `lib/tree.js` computes the tree, ancestors, descendants,
  and siblings from the flat `fatherId` relationships **on every request** — the
  tree is never hard-coded, so an admin edit is reflected immediately everywhere.

### Why not Next.js / Postgres / Supabase, as the brief suggested?

The brief explicitly allows deviating from its suggested stack "if you have a
better architecture" and asks for technology choices to be explained. This
project had to be handed over as a single downloadable, runnable folder with no
guarantee of internet access to run `npm install`. A zero-dependency Node server
removes that entire failure mode: it runs anywhere Node 18+ is installed, with
one command, forever. The data-access layer (`lib/store.js`) is written as a
repository/interface on purpose, so swapping the JSON file for Postgres/Supabase
later is a matter of rewriting that one file — see §K "Migrating to a real
database."

---

## B. Database schema (current: JSON file; see §K for SQL)

**Person** (`data/db.json` → `people[]`)

| Field | Type | Notes |
|---|---|---|
| `id` | string | `p001`, `p002`, … |
| `fullName` | string | required |
| `fatherId` | string\|null | references another person's `id` |
| `motherId` | string\|null | present in schema, unused — not in source |
| `birthDate` | string\|null | kept exactly as the source wrote it |
| `deathDate` | string\|null | |
| `status` | `"alive"` \| `"deceased"` \| null | |
| `generation` | number\|null | |
| `branch` / `subBranch` | string\|null | |
| `notes` | string\|null | |
| `photo` | string\|null | filename under `public/uploads/`, or a URL |
| `verified` | boolean | `false` = flagged for admin review |
| `createdAt` / `updatedAt` | ISO timestamp | |

**Relationship**: modeled implicitly via `fatherId` (parent → child). No spouse
relationships exist in the source, so none are stored (the field is described
here for the future — see §J).

**Branch**: not a separate table — a person's `branch` / `subBranch` strings
group them; the Admin Dashboard's Branches tab can rename a branch across every
person in it in one action.

**Admin**: `data/config.json` — `adminUsername`, a PBKDF2 `passwordHash` + `salt`,
and a `sessionSecret`. Sessions are held in memory (see §I security checklist).

**Audit log**: `data/audit.json` — append-only list of `{action, actor, target,
before, after, timestamp}`.

---

## C. Project structure

```
family-tree-app/
├── server.js              # HTTP server + all API routes
├── lib/
│   ├── store.js           # data access layer (repository pattern)
│   ├── tree.js             # tree/ancestors/descendants/siblings, derived not stored
│   ├── auth.js             # password hashing + session tokens
│   └── csv.js               # CSV encode/decode for import/export
├── data/
│   ├── db.json              # the database
│   ├── audit.json            # audit log
│   └── config.json            # admin credentials (hash only)
├── scripts/
│   └── build_seed.py         # documented PDF → db.json transformation
├── docs/
│   └── DATA_EXTRACTION.md     # full extraction write-up + ambiguities
├── public/
│   ├── index.html, tree.html, people.html, person.html,
│   │   branches.html, branch.html, search.html
│   ├── admin/login.html, admin/dashboard.html
│   ├── css/ (style.css, tree.css, admin.css)
│   ├── js/  (chrome.js, api.js, tree.js, people.js, person.js, admin-dashboard.js)
│   └── uploads/               # admin-uploaded photos live here
├── tests/test.js              # runs the server and exercises the API
└── package.json
```

---

## D. Setup — running it locally

**Requirement:** Node.js 18 or later. (Python 3 is only needed if you want to
re-run the seed script; it is not needed to run the app itself.)

```bash
cd family-tree-app
node server.js
```

Open **http://localhost:3000**. That's it — no install step, no environment
variables required to get started.

To re-seed the database from scratch (wipes any admin edits):

```bash
rm data/db.json data/audit.json data/config.json
python3 scripts/build_seed.py
```

To run the test suite:

```bash
node tests/test.js
```

---

## E. Admin instructions

**Default login** (change this — see §I):
- URL: `/admin/login`
- Username: `admin`
- Password: `MazidKhail2026!`

| Task | How |
|---|---|
| **Log in** | Go to `/admin/login`, enter the credentials above. |
| **Add a member** | Dashboard → People → **+ Add person**. Only "Full name" is required; leave anything unknown blank. |
| **Edit a member** | Dashboard → People → **Edit** on their row. |
| **Delete a member** | Dashboard → People → **Delete**. If they have recorded children you'll be asked to confirm deleting the whole branch (cascade) or cancel. |
| **Add/change a relationship** | Edit the person and change their **Father** dropdown. The server rejects any change that would make someone their own ancestor. |
| **Manage branches** | Dashboard → Branches → rename a branch to relabel every person in it at once. |
| **Import data** | Dashboard → Import → paste JSON/CSV or choose a file → **Preview** (shows errors and duplicates, writes nothing) → **Confirm** to commit. |
| **Export data** | Dashboard → Export → download as JSON or CSV. |
| **View history** | Dashboard → Audit Log — every add/edit/delete/import/export, with before/after values. |
| **Change the admin password** | There's no in-app password reset (keeping the app dependency-free). Edit `data/config.json` with a new hash, generated by re-running the relevant part of `scripts/build_seed.py` (delete `data/config.json` and re-run the script for a fresh random password, or adapt the `hashPassword`/pbkdf2 snippet in `lib/auth.js`). |

---

## F. Public site guide

- **Home** (`/`) — live stats and recently added records.
- **Family Tree** (`/tree`) — switch between **Traditional** (collapsible
  generational list with connector lines) and **Interactive** (pan/zoom SVG map;
  click a person to highlight their ancestors and descendants). Search box jumps
  to and highlights a match in either view.
- **People** (`/people`) — searchable, filterable, paginated list of everyone.
- **Person profile** (`/person?id=...`) — shows only the fields that exist for
  that person, with links to father, children, siblings, and ancestor chain.
- **Branches** (`/branches`, `/branch?name=...`) — each major branch's own tree.
- **Search** (`/search`) — search by name, father's name, branch, or generation.
- **Get the App** (`/install`) — see §F.1 below.

### F.1 Get the App — QR code + home-screen install

The site is a **Progressive Web App (PWA)**, not a separate `.apk`. That's a
deliberate choice: it means anyone can install it with no app store, no build
step, and — most importantly — **it stays perfectly in sync with the web**,
because it *is* the web site, just running full-screen with a home-screen icon.
There is no separate copy of the data that could go stale.

Visit `/install` (linked as **"Get the App"** in the top navigation) to:

1. **Scan the QR code** with a phone camera — it opens the live site on that
   phone.
2. **Tap "Add to Home Screen"** (Android/Chrome shows this as a button on the
   page automatically; iPhone/iPad needs the manual Safari steps shown on that
   same page, since iOS Safari doesn't support the automatic install prompt).

Once installed, the icon opens the site in its own window (no browser address
bar), exactly like a native app — but every page load still talks to the same
live server, so anything an admin adds or edits on the web shows up in the
installed app immediately, with no update to download.

Technical notes: `public/manifest.webmanifest` declares the app name, icons,
and colors; `public/service-worker.js` is intentionally a pass-through (it
never caches pages or API responses) purely to satisfy the browser's
installability requirement, without risking stale data. Icons live in
`public/icons/`.

> **Important:** Android's automatic "Add to Home Screen" button and service
> worker registration only work over **HTTPS** (or `localhost` on the same
> machine) — this is a browser security requirement, not something this app
> controls. If you run `node server.js` on a laptop and scan the QR code from
> a phone over plain `http://192.168.x.x:3000`, the phone can browse the site
> fine, but the automatic install button may not appear (iPhone's manual
> "Share → Add to Home Screen" still works regardless). Deploy behind HTTPS
> (§H) for the one-tap install experience everywhere.

---

## G. Import/export format

JSON: `{"people": [ {fullName, fatherId, birthDate, deathDate, status,
generation, branch, subBranch, notes, photo, verified}, ... ] }` (an array also
works). CSV: same fields as columns, one row per person, matching the file you'd
get from **Export**. `fatherId` refers to an existing person's `id` — for brand
new people being imported together, leave `fatherId` blank and set it via Edit
after import, or import parents in an earlier batch first.

---

## H. Deployment

The app is a single Node process with a file-based data directory, so it deploys
anywhere that gives you a persistent filesystem and lets you run `node server.js`:

1. **Any VPS (DigitalOcean, Linode, a home server, etc.)**
   - Install Node.js 18+.
   - Copy this folder to the server.
   - `cd family-tree-app && PORT=80 node server.js` (or run behind Nginx/Caddy as
     a reverse proxy on port 3000, which is the standard, more secure setup).
   - Use a process manager so it restarts on crash/reboot: `pm2 start server.js`
     or a `systemd` unit calling `node server.js`.
   - Put it behind HTTPS (Caddy or Nginx + Let's Encrypt) — required so the
     admin session cookie travels encrypted.
2. **Render / Railway / Fly.io** (simplest managed option)
   - New "Web Service" from this repo/folder, build command: none, start
     command: `node server.js`.
   - **Important**: these platforms often use an ephemeral filesystem — attach a
     persistent volume mounted so `data/` survives redeploys, or the database
     resets on every deploy.
3. **A machine you already control** — just `node server.js` inside a `tmux`/
   `screen` session or as a background service.

**Domain**: point your domain's DNS at the server, then put it behind Nginx/Caddy
for HTTPS + the domain name; the app itself doesn't need any domain-specific
configuration.

**Backups**: since the whole database is `data/db.json` + `data/audit.json`, a
backup is just copying that folder (or scheduling `Export → JSON` from the admin
dashboard periodically).

---

## I. Security checklist

- [x] Public routes are **read-only** at the API layer, not just hidden in the
      UI — every `/api/admin/*` write route calls `requireAdmin()` server-side.
- [x] Passwords are never stored in plaintext — PBKDF2-SHA256, 100,000
      iterations, random salt (`lib/auth.js`).
- [x] Session tokens are random 256-bit values, `HttpOnly` cookies (not
      readable by page JavaScript), `SameSite=Lax`, 8-hour expiry.
- [x] Database credentials: none exist to leak — the JSON file lives outside
      `public/` and is never served as a static file.
- [x] Input validation: `fullName` required; `fatherId` must reference a real
      person; relationship changes are checked for cycles before saving.
- [x] Request bodies are size-limited (5 MB) to reduce abuse surface.
- [x] Errors returned to the client never include stack traces or file paths.
- [ ] **HTTPS** is not built into `server.js` — deploy behind Nginx/Caddy/a
      platform load balancer that terminates TLS (see §H). Do this before
      exposing the admin login on the open internet.
- [ ] **Rate limiting** on `/api/admin/login` is not implemented — add it at
      the reverse-proxy layer (e.g. Nginx `limit_req`) for production use.
- [ ] Change the default admin password before sharing the site link (§E).

---

## J. Future improvements (optional, not required)

- Spouse relationships, if the family later documents marriages.
- Real file-upload endpoint for photos (currently: drop an image into
  `public/uploads/` and reference its filename in the person's Photo field).
- Two-factor auth / password-reset flow for the admin account.
- Multiple admin accounts with per-branch permissions.
- Tree virtualization for very large trees (thousands of members) — the current
  interactive canvas renders every node directly, which is fine at this family's
  size but would benefit from windowing well beyond a few thousand people.

---

## K. Migrating to a real database

`lib/store.js` exposes `getAllPeople`, `getPersonById`, `createPerson`,
`updatePerson`, `deletePerson`, `wouldCreateCycle`, plus the audit helpers — no
other file touches `data/*.json` directly. To move to Postgres/Supabase:

```sql
create table people (
  id text primary key,
  full_name text not null,
  father_id text references people(id),
  mother_id text references people(id),
  birth_date text,
  death_date text,
  status text,
  generation int,
  branch text,
  sub_branch text,
  notes text,
  photo text,
  verified boolean default true,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);
create table audit_log (
  id text primary key,
  action text not null,
  actor text,
  target text,
  before jsonb,
  after jsonb,
  timestamp timestamptz default now()
);
```

Rewrite the functions in `lib/store.js` to run SQL against that schema (e.g. with
the `pg` package) instead of reading/writing `db.json`; `server.js` and every
route handler stay exactly the same, since they only ever call `Store.*`.
