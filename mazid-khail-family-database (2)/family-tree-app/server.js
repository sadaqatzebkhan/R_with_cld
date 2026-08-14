// server.js
// Mazid Khail Family Database - zero-dependency Node HTTP server.
// Run: node server.js   (Node 18+)

const http = require('http');
const fs = require('fs');
const path = require('path');
const { URL } = require('url');

const Store = require('./lib/store');
const Tree = require('./lib/tree');
const Auth = require('./lib/auth');
const Csv = require('./lib/csv');

const PORT = process.env.PORT || 3000;
const PUBLIC_DIR = path.join(__dirname, 'public');
const COOKIE_NAME = 'mk_session';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.webmanifest': 'application/manifest+json',
};

// ---------------------------------------------------------------------------
// helpers
// ---------------------------------------------------------------------------
function send(res, status, body, headers = {}) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', ...headers });
  res.end(JSON.stringify(body));
}

function sendError(res, status, message) {
  send(res, status, { error: message });
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let data = '';
    let size = 0;
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > 5 * 1024 * 1024) { // 5MB guard
        reject(new Error('Body too large'));
        req.destroy();
        return;
      }
      data += chunk;
    });
    req.on('end', () => {
      if (!data) return resolve({});
      try {
        resolve(JSON.parse(data));
      } catch (e) {
        reject(new Error('Invalid JSON body'));
      }
    });
    req.on('error', reject);
  });
}

function getSessionFromReq(req) {
  const cookies = Auth.parseCookies(req.headers.cookie);
  return Auth.getSession(cookies[COOKIE_NAME]);
}

function requireAdmin(req, res) {
  const session = getSessionFromReq(req);
  if (!session) {
    sendError(res, 401, 'Authentication required');
    return null;
  }
  return session;
}

function personSummary(p) {
  return {
    id: p.id, fullName: p.fullName, fatherId: p.fatherId,
    generation: p.generation, branch: p.branch, subBranch: p.subBranch,
    status: p.status, verified: p.verified, photo: p.photo,
    birthDate: p.birthDate, deathDate: p.deathDate,
  };
}

function personFull(people, p) {
  const father = p.fatherId ? Tree.byId(people).get(p.fatherId) : null;
  return {
    ...p,
    father: father ? personSummary(father) : null,
    children: Tree.children(people, p.id).map(personSummary),
    siblings: Tree.siblings(people, p.id).map(personSummary),
    ancestors: Tree.ancestors(people, p.id).map(personSummary),
    descendantCount: Tree.descendants(people, p.id).length,
  };
}

// ---------------------------------------------------------------------------
// static file serving
// ---------------------------------------------------------------------------
function serveStatic(req, res, pathname) {
  let rel = pathname === '/' ? '/index.html' : pathname;
  // default-extension for pretty routes like /admin -> /admin/index.html
  let filePath = path.normalize(path.join(PUBLIC_DIR, rel));
  if (!filePath.startsWith(PUBLIC_DIR)) {
    sendError(res, 403, 'Forbidden');
    return;
  }
  fs.stat(filePath, (err, stat) => {
    if (err || !stat.isFile()) {
      // SPA-ish fallback for clean URLs without extension
      if (!path.extname(filePath)) {
        const withHtml = filePath + '.html';
        fs.readFile(withHtml, (err2, data) => {
          if (err2) {
            res.writeHead(404, { 'Content-Type': 'text/html' });
            res.end('<h1>404 - Not found</h1><p><a href="/">Go home</a></p>');
            return;
          }
          res.writeHead(200, { 'Content-Type': MIME['.html'] });
          res.end(data);
        });
        return;
      }
      res.writeHead(404, { 'Content-Type': 'text/html' });
      res.end('<h1>404 - Not found</h1><p><a href="/">Go home</a></p>');
      return;
    }
    const ext = path.extname(filePath);
    fs.readFile(filePath, (err2, data) => {
      if (err2) { sendError(res, 500, 'Read error'); return; }
      res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
      res.end(data);
    });
  });
}

// ---------------------------------------------------------------------------
// API handlers
// ---------------------------------------------------------------------------
async function handleApi(req, res, url) {
  const parts = url.pathname.split('/').filter(Boolean); // ['api', ...]
  const seg = parts.slice(1); // drop 'api'
  const method = req.method;

  // ---- public: people --------------------------------------------------
  if (seg[0] === 'people' && seg.length === 1 && method === 'GET') {
    let people = Store.getAllPeople();
    const q = url.searchParams.get('q');
    const branch = url.searchParams.get('branch');
    const generation = url.searchParams.get('generation');
    if (q) {
      const needle = q.toLowerCase();
      people = people.filter((p) => p.fullName.toLowerCase().includes(needle));
    }
    if (branch) people = people.filter((p) => p.branch === branch);
    if (generation) people = people.filter((p) => String(p.generation) === generation);
    return send(res, 200, { people: people.map(personSummary), total: people.length });
  }

  if (seg[0] === 'people' && seg.length === 2 && method === 'GET') {
    const people = Store.getAllPeople();
    const p = Store.getPersonById(seg[1]);
    if (!p) return sendError(res, 404, 'Person not found');
    return send(res, 200, personFull(people, p));
  }

  // ---- public: tree -------------------------------------------------
  if (seg[0] === 'tree' && method === 'GET') {
    return send(res, 200, { tree: Tree.fullTree(Store.getAllPeople()) });
  }

  if (seg[0] === 'people' && seg[2] === 'descendants' && method === 'GET') {
    const people = Store.getAllPeople();
    const p = Store.getPersonById(seg[1]);
    if (!p) return sendError(res, 404, 'Person not found');
    const node = Tree.buildNode(people, p);
    return send(res, 200, { tree: [node] });
  }

  // ---- public: branches -----------------------------------------------
  if (seg[0] === 'branches' && seg.length === 1 && method === 'GET') {
    const people = Store.getAllPeople();
    const map = new Map();
    for (const p of people) {
      const key = p.branch || 'Unverified Records';
      if (!map.has(key)) map.set(key, { name: key, count: 0, subBranches: new Set() });
      const entry = map.get(key);
      entry.count++;
      if (p.subBranch) entry.subBranches.add(p.subBranch);
    }
    const branches = [...map.values()].map((b) => ({
      name: b.name, count: b.count, subBranches: [...b.subBranches].sort(),
    }));
    return send(res, 200, { branches });
  }

  if (seg[0] === 'branches' && seg.length === 2 && method === 'GET') {
    const branchName = decodeURIComponent(seg[1]);
    const people = Store.getAllPeople().filter((p) => (p.branch || 'Unverified Records') === branchName);
    const heads = people.filter((p) => !p.fatherId || !people.find((x) => x.id === p.fatherId));
    const tree = heads.map((h) => Tree.buildNode(people, h));
    return send(res, 200, { branch: branchName, tree, total: people.length });
  }

  // ---- public: stats ----------------------------------------------------
  if (seg[0] === 'stats' && method === 'GET') {
    const people = Store.getAllPeople();
    const generations = new Set(people.map((p) => p.generation).filter((g) => g != null));
    const branches = new Set(people.map((p) => p.branch).filter(Boolean));
    const alive = people.filter((p) => p.status === 'alive').length;
    const deceased = people.filter((p) => p.status === 'deceased').length;
    const unverified = people.filter((p) => !p.verified).length;
    const recent = [...people]
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
      .slice(0, 5)
      .map(personSummary);
    return send(res, 200, {
      totalMembers: people.length,
      totalGenerations: generations.size,
      totalBranches: branches.size,
      knownLiving: alive,
      knownDeceased: deceased,
      flaggedForVerification: unverified,
      recentlyAdded: recent,
    });
  }

  // ---- admin: auth --------------------------------------------------
  if (seg[0] === 'admin' && seg[1] === 'login' && method === 'POST') {
    const body = await readBody(req);
    if (!body.username || !body.password) return sendError(res, 400, 'Username and password required');
    if (!Auth.verifyLogin(body.username, body.password)) {
      return sendError(res, 401, 'Invalid username or password');
    }
    const token = Auth.createSession(body.username);
    Store.addAudit({ action: 'Admin login', actor: body.username, target: null, before: null, after: null });
    res.setHeader('Set-Cookie', `${COOKIE_NAME}=${token}; HttpOnly; Path=/; SameSite=Lax; Max-Age=28800`);
    return send(res, 200, { ok: true, username: body.username });
  }

  if (seg[0] === 'admin' && seg[1] === 'logout' && method === 'POST') {
    const cookies = Auth.parseCookies(req.headers.cookie);
    Auth.destroySession(cookies[COOKIE_NAME]);
    res.setHeader('Set-Cookie', `${COOKIE_NAME}=; HttpOnly; Path=/; SameSite=Lax; Max-Age=0`);
    return send(res, 200, { ok: true });
  }

  if (seg[0] === 'admin' && seg[1] === 'me' && method === 'GET') {
    const session = getSessionFromReq(req);
    if (!session) return sendError(res, 401, 'Not authenticated');
    return send(res, 200, { username: session.username });
  }

  // ---- everything below requires admin auth ------------------------
  if (seg[0] === 'admin') {
    const session = requireAdmin(req, res);
    if (!session) return;

    if (seg[1] === 'audit' && method === 'GET') {
      return send(res, 200, { audit: Store.getAudit() });
    }

    if (seg[1] === 'people' && seg.length === 2 && method === 'POST') {
      const body = await readBody(req);
      if (!body.fullName || !body.fullName.trim()) return sendError(res, 400, 'fullName is required');
      if (body.fatherId && !Store.getPersonById(body.fatherId)) return sendError(res, 400, 'fatherId does not exist');
      const person = Store.createPerson(body);
      Store.addAudit({ action: 'Person added', actor: session.username, target: person.id, before: null, after: person });
      return send(res, 201, person);
    }

    if (seg[1] === 'people' && seg.length === 3 && method === 'PUT') {
      const id = seg[2];
      const body = await readBody(req);
      if (!Store.getPersonById(id)) return sendError(res, 404, 'Person not found');
      if (body.fatherId) {
        if (!Store.getPersonById(body.fatherId)) return sendError(res, 400, 'fatherId does not exist');
        if (Store.wouldCreateCycle(id, body.fatherId)) return sendError(res, 400, 'That would create a circular relationship (a person cannot be their own ancestor)');
      }
      const result = Store.updatePerson(id, body);
      Store.addAudit({ action: 'Person updated', actor: session.username, target: id, before: result.before, after: result.after });
      return send(res, 200, result.after);
    }

    if (seg[1] === 'people' && seg.length === 3 && method === 'DELETE') {
      const id = seg[2];
      const cascade = url.searchParams.get('cascade') === 'true';
      const person = Store.getPersonById(id);
      if (!person) return sendError(res, 404, 'Person not found');
      const result = Store.deletePerson(id, { cascade });
      if (result && result.error === 'HAS_CHILDREN') {
        return send(res, 409, {
          error: 'HAS_CHILDREN',
          message: `${person.fullName} has ${result.children.length} recorded child(ren). Reassign them or delete with ?cascade=true to remove the whole branch.`,
          children: result.children.map(personSummary),
        });
      }
      Store.addAudit({ action: 'Person deleted', actor: session.username, target: id, before: person, after: null });
      return send(res, 200, { ok: true, removed: result.removed.map((p) => p.id) });
    }

    if (seg[1] === 'validate-relationship' && method === 'POST') {
      const body = await readBody(req);
      const cycle = Store.wouldCreateCycle(body.personId, body.fatherId);
      return send(res, 200, { valid: !cycle, reason: cycle ? 'Would create a circular relationship' : null });
    }

    if (seg[1] === 'export' && method === 'GET') {
      const format = url.searchParams.get('format') || 'json';
      const people = Store.getAllPeople();
      Store.addAudit({ action: 'Data exported', actor: session.username, target: null, before: null, after: `${format} (${people.length} records)` });
      if (format === 'csv') {
        res.writeHead(200, {
          'Content-Type': 'text/csv; charset=utf-8',
          'Content-Disposition': 'attachment; filename="family-data.csv"',
        });
        return res.end(Csv.toCsv(people));
      }
      res.writeHead(200, {
        'Content-Type': 'application/json; charset=utf-8',
        'Content-Disposition': 'attachment; filename="family-data.json"',
      });
      return res.end(JSON.stringify({ people }, null, 2));
    }

    if (seg[1] === 'import' && seg[2] === 'preview' && method === 'POST') {
      const body = await readBody(req);
      const rows = body.format === 'csv' ? Csv.fromCsv(body.content) : (JSON.parse(body.content).people || JSON.parse(body.content));
      const existingNames = new Set(Store.getAllPeople().map((p) => p.fullName.toLowerCase()));
      const errors = [];
      const duplicates = [];
      rows.forEach((r, i) => {
        if (!r.fullName || !String(r.fullName).trim()) errors.push(`Row ${i + 1}: missing fullName`);
        if (r.fullName && existingNames.has(String(r.fullName).toLowerCase())) duplicates.push(r.fullName);
      });
      return send(res, 200, { rowCount: rows.length, errors, duplicates, sample: rows.slice(0, 10) });
    }

    if (seg[1] === 'import' && seg[2] === 'commit' && method === 'POST') {
      const body = await readBody(req);
      const rows = body.format === 'csv' ? Csv.fromCsv(body.content) : (JSON.parse(body.content).people || JSON.parse(body.content));
      let added = 0;
      for (const r of rows) {
        if (!r.fullName) continue;
        Store.createPerson(r);
        added++;
      }
      Store.addAudit({ action: 'Data imported', actor: session.username, target: null, before: null, after: `${added} record(s) added` });
      return send(res, 200, { ok: true, added });
    }

    return sendError(res, 404, 'Unknown admin endpoint');
  }

  return sendError(res, 404, 'Unknown API endpoint');
}

// ---------------------------------------------------------------------------
// server
// ---------------------------------------------------------------------------
const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);

  if (url.pathname.startsWith('/api/')) {
    try {
      await handleApi(req, res, url);
    } catch (e) {
      console.error(e);
      sendError(res, 500, e.message || 'Internal server error');
    }
    return;
  }

  serveStatic(req, res, url.pathname);
});

server.listen(PORT, () => {
  console.log(`Mazid Khail Family Database running at http://localhost:${PORT}`);
});
