// lib/csv.js
const FIELDS = [
  'id', 'fullName', 'fatherId', 'motherId', 'birthDate', 'deathDate',
  'status', 'generation', 'branch', 'subBranch', 'notes', 'photo', 'verified',
];

function esc(v) {
  if (v === null || v === undefined) return '';
  const s = String(v);
  if (/[",\n]/.test(s)) return '"' + s.replace(/"/g, '""') + '"';
  return s;
}

function toCsv(people) {
  const lines = [FIELDS.join(',')];
  for (const p of people) {
    lines.push(FIELDS.map((f) => esc(p[f])).join(','));
  }
  return lines.join('\n');
}

function parseCsvLine(line) {
  const out = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (inQuotes) {
      if (c === '"') {
        if (line[i + 1] === '"') { cur += '"'; i++; } else { inQuotes = false; }
      } else {
        cur += c;
      }
    } else if (c === '"') {
      inQuotes = true;
    } else if (c === ',') {
      out.push(cur);
      cur = '';
    } else {
      cur += c;
    }
  }
  out.push(cur);
  return out;
}

function fromCsv(text) {
  const rows = text.split(/\r?\n/).filter((r) => r.length > 0);
  if (!rows.length) return [];
  const headers = parseCsvLine(rows[0]);
  return rows.slice(1).map((row) => {
    const cells = parseCsvLine(row);
    const obj = {};
    headers.forEach((h, i) => { obj[h] = cells[i] !== undefined ? cells[i] : ''; });
    if (obj.generation !== undefined) {
      obj.generation = obj.generation === '' ? null : Number(obj.generation);
    }
    if (obj.verified !== undefined) obj.verified = obj.verified === 'true';
    for (const key of ['fatherId', 'motherId', 'birthDate', 'deathDate', 'status', 'branch', 'subBranch', 'notes', 'photo']) {
      if (obj[key] === '') obj[key] = null;
    }
    return obj;
  });
}

module.exports = { toCsv, fromCsv, FIELDS };
