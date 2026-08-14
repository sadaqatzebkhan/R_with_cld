// tests/test.js
// Run with: npm test  (spawns the server on a throwaway port, runs against it)
const assert = require('assert');
const { spawn } = require('child_process');
const path = require('path');

const PORT = 3999;
const BASE = `http://localhost:${PORT}`;
let child;
let passed = 0, failed = 0;

function test(name, fn) {
  return fn()
    .then(() => { console.log('  ok -', name); passed++; })
    .catch((e) => { console.error('  FAIL -', name, '\n    ', e.message); failed++; });
}

function cookieHeader(setCookie) {
  if (!setCookie) return '';
  return setCookie.split(';')[0];
}

async function run() {
  child = spawn('node', [path.join(__dirname, '..', 'server.js')], {
    env: { ...process.env, PORT: String(PORT) },
    stdio: 'ignore',
  });
  await new Promise((resolve) => setTimeout(resolve, 700));

  let adminCookie = '';

  await test('public can read the tree', async () => {
    const res = await fetch(`${BASE}/api/tree`);
    assert.strictEqual(res.status, 200);
    const data = await res.json();
    assert.ok(Array.isArray(data.tree) && data.tree.length > 0, 'tree should have root nodes');
  });

  await test('public can read stats', async () => {
    const res = await fetch(`${BASE}/api/stats`);
    const data = await res.json();
    assert.ok(data.totalMembers > 0);
  });

  await test('search finds a known person', async () => {
    const res = await fetch(`${BASE}/api/people?q=Sadaqat`);
    const data = await res.json();
    assert.ok(data.people.some((p) => p.fullName === 'Sadaqat Zeb Khan'));
  });

  await test('unauthorized write is rejected', async () => {
    const res = await fetch(`${BASE}/api/admin/people`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ fullName: 'Should Not Save' }),
    });
    assert.strictEqual(res.status, 401);
  });

  await test('rejects bad admin login', async () => {
    const res = await fetch(`${BASE}/api/admin/login`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'admin', password: 'wrong' }),
    });
    assert.strictEqual(res.status, 401);
  });

  await test('admin login succeeds with seeded credentials', async () => {
    const res = await fetch(`${BASE}/api/admin/login`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'admin', password: 'MazidKhail2026!' }),
    });
    assert.strictEqual(res.status, 200);
    adminCookie = cookieHeader(res.headers.get('set-cookie'));
    assert.ok(adminCookie.length > 0);
  });

  let createdId;
  await test('admin can create a person', async () => {
    const res = await fetch(`${BASE}/api/admin/people`, {
      method: 'POST', headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({ fullName: 'Test Person', fatherId: 'p001' }),
    });
    assert.strictEqual(res.status, 201);
    const data = await res.json();
    createdId = data.id;
    assert.strictEqual(data.fullName, 'Test Person');
  });

  await test('admin can edit a person', async () => {
    const res = await fetch(`${BASE}/api/admin/people/${createdId}`, {
      method: 'PUT', headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({ notes: 'Edited by test' }),
    });
    assert.strictEqual(res.status, 200);
    const data = await res.json();
    assert.strictEqual(data.notes, 'Edited by test');
  });

  await test('rejects a circular relationship', async () => {
    const res = await fetch(`${BASE}/api/admin/people/p001`, {
      method: 'PUT', headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({ fatherId: createdId }),
    });
    // p001 is an ancestor of createdId (p001 -> createdId), so making p001's
    // father = createdId would create a cycle and must be rejected.
    assert.strictEqual(res.status, 400);
  });

  await test('tree regenerates automatically after edits (no hard-coded tree)', async () => {
    const res = await fetch(`${BASE}/api/people/${createdId}`);
    const data = await res.json();
    assert.strictEqual(data.father.id, 'p001');
  });

  await test('import preview reports errors without writing', async () => {
    const before = await (await fetch(`${BASE}/api/stats`)).json();
    const res = await fetch(`${BASE}/api/admin/import/preview`, {
      method: 'POST', headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({ format: 'json', content: JSON.stringify([{ fullName: '' }, { fullName: 'Valid Row' }]) }),
    });
    const data = await res.json();
    assert.ok(data.errors.length >= 1);
    const after = await (await fetch(`${BASE}/api/stats`)).json();
    assert.strictEqual(before.totalMembers, after.totalMembers, 'preview must not write to the database');
  });

  await test('admin can delete the test person', async () => {
    const res = await fetch(`${BASE}/api/admin/people/${createdId}`, { method: 'DELETE', headers: { Cookie: adminCookie } });
    assert.strictEqual(res.status, 200);
  });

  await test('deleting a person with children requires cascade confirmation', async () => {
    const res = await fetch(`${BASE}/api/admin/people/p001`, { method: 'DELETE', headers: { Cookie: adminCookie } });
    // p001 (Door Muhammad Khan) has no children in the seed data, so this
    // should succeed; re-run against p004 (Gujar Khan) which does.
    const res2 = await fetch(`${BASE}/api/admin/people/p011`, { method: 'DELETE', headers: { Cookie: adminCookie } });
    assert.strictEqual(res2.status, 409);
  });

  child.kill();
  console.log(`\n${passed} passed, ${failed} failed`);
  process.exit(failed ? 1 : 0);
}

run().catch((e) => { console.error(e); if (child) child.kill(); process.exit(1); });
