// lib/store.js
// A small repository layer around the JSON file "database". Every read/write
// to people, audit logs, and config goes through here - route handlers never
// touch the filesystem directly. This is the seam you'd replace with a real
// Postgres/Supabase client (see README "Migrating to a real database").

const fs = require('fs');
const path = require('path');

const DATA_DIR = path.join(__dirname, '..', 'data');
const DB_FILE = path.join(DATA_DIR, 'db.json');
const AUDIT_FILE = path.join(DATA_DIR, 'audit.json');
const CONFIG_FILE = path.join(DATA_DIR, 'config.json');

function readJson(file, fallback) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (e) {
    return fallback;
  }
}

function writeJsonAtomic(file, data) {
  const tmp = file + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tmp, file);
}

let _cache = null;
function load() {
  if (!_cache) {
    _cache = readJson(DB_FILE, { people: [] });
  }
  return _cache;
}
function persist() {
  writeJsonAtomic(DB_FILE, _cache);
}

function nextId() {
  const nums = load().people
    .map((p) => parseInt(String(p.id).replace(/\D/g, ''), 10))
    .filter((n) => !Number.isNaN(n));
  const max = nums.length ? Math.max(...nums) : 0;
  return 'p' + String(max + 1).padStart(3, '0');
}

const Store = {
  getConfig() {
    return readJson(CONFIG_FILE, {});
  },

  getAllPeople() {
    return load().people;
  },

  getPersonById(id) {
    return load().people.find((p) => p.id === id) || null;
  },

  findByName(name) {
    const n = name.trim().toLowerCase();
    return load().people.filter((p) => p.fullName.toLowerCase() === n);
  },

  createPerson(data) {
    const now = new Date().toISOString();
    const person = {
      id: nextId(),
      fullName: data.fullName,
      fatherId: data.fatherId || null,
      motherId: data.motherId || null,
      birthDate: data.birthDate || null,
      deathDate: data.deathDate || null,
      status: data.status || null,
      generation: data.generation != null ? data.generation : null,
      branch: data.branch || null,
      subBranch: data.subBranch || null,
      notes: data.notes || null,
      photo: data.photo || null,
      verified: data.verified != null ? data.verified : true,
      createdAt: now,
      updatedAt: now,
    };
    load().people.push(person);
    persist();
    return person;
  },

  updatePerson(id, patch) {
    const person = this.getPersonById(id);
    if (!person) return null;
    const before = { ...person };
    const allowed = [
      'fullName', 'fatherId', 'motherId', 'birthDate', 'deathDate',
      'status', 'generation', 'branch', 'subBranch', 'notes', 'photo',
      'verified',
    ];
    for (const key of allowed) {
      if (Object.prototype.hasOwnProperty.call(patch, key)) {
        person[key] = patch[key];
      }
    }
    person.updatedAt = new Date().toISOString();
    persist();
    return { before, after: person };
  },

  deletePerson(id, { cascade } = {}) {
    const db = load();
    const person = this.getPersonById(id);
    if (!person) return null;
    const children = db.people.filter((p) => p.fatherId === id);
    if (children.length && !cascade) {
      return { error: 'HAS_CHILDREN', children };
    }
    let removed = [person];
    if (cascade) {
      // remove the whole subtree
      const toRemove = new Set([id]);
      let changed = true;
      while (changed) {
        changed = false;
        for (const p of db.people) {
          if (p.fatherId && toRemove.has(p.fatherId) && !toRemove.has(p.id)) {
            toRemove.add(p.id);
            changed = true;
          }
        }
      }
      removed = db.people.filter((p) => toRemove.has(p.id));
      db.people = db.people.filter((p) => !toRemove.has(p.id));
    } else {
      db.people = db.people.filter((p) => p.id !== id);
    }
    persist();
    return { removed };
  },

  wouldCreateCycle(personId, newFatherId) {
    if (!newFatherId) return false;
    if (personId === newFatherId) return true;
    let cur = this.getPersonById(newFatherId);
    const seen = new Set();
    while (cur) {
      if (cur.id === personId) return true;
      if (seen.has(cur.id)) return true; // pre-existing cycle guard
      seen.add(cur.id);
      cur = cur.fatherId ? this.getPersonById(cur.fatherId) : null;
    }
    return false;
  },

  replaceAll(people) {
    _cache = { people };
    persist();
  },

  // --- audit -------------------------------------------------------------
  getAudit() {
    return readJson(AUDIT_FILE, []);
  },

  addAudit(entry) {
    const log = this.getAudit();
    log.unshift({
      id: 'a' + String(log.length + 1).padStart(4, '0'),
      timestamp: new Date().toISOString(),
      ...entry,
    });
    writeJsonAtomic(AUDIT_FILE, log.slice(0, 2000));
  },
};

module.exports = Store;
