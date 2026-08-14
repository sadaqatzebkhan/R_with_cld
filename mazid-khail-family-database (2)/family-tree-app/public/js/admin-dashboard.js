// admin-dashboard.js
let ALL_PEOPLE = [];
let NAME_BY_ID = new Map();

async function guard() {
  try {
    const me = await Api.get('/admin/me');
    document.getElementById('admin-username').textContent = me.username;
  } catch (e) {
    window.location.href = '/admin/login';
  }
}

function switchTab(tab) {
  document.querySelectorAll('.admin-tab').forEach((b) => b.classList.toggle('active', b.dataset.tab === tab));
  document.querySelectorAll('.admin-panel').forEach((p) => { p.hidden = p.id !== 'tab-' + tab; });
  if (tab === 'branches') renderBranches();
  if (tab === 'audit') renderAudit();
}

async function loadPeople() {
  const data = await Api.get('/people');
  ALL_PEOPLE = data.people;
  NAME_BY_ID = new Map(ALL_PEOPLE.map((p) => [p.id, p.fullName]));
}

function renderPeopleTable() {
  const q = document.getElementById('admin-search').value.trim().toLowerCase();
  const list = q ? ALL_PEOPLE.filter((p) => p.fullName.toLowerCase().includes(q)) : ALL_PEOPLE;
  document.getElementById('admin-people-tbody').innerHTML = list.map((p) => `
    <tr>
      <td>${escapeHtml(p.fullName)} ${!p.verified ? '<span class="badge badge-flag">flag</span>' : ''}</td>
      <td class="muted">${p.fatherId ? escapeHtml(NAME_BY_ID.get(p.fatherId) || '') : '—'}</td>
      <td class="muted">${escapeHtml(p.branch || '—')}</td>
      <td class="muted">${p.generation || '—'}</td>
      <td class="muted">${p.status || '—'}</td>
      <td class="flex gap-8">
        <button class="btn btn-sm" data-edit="${p.id}">Edit</button>
        <button class="btn btn-sm btn-danger" data-del="${p.id}">Delete</button>
      </td>
    </tr>`).join('');
  document.querySelectorAll('[data-edit]').forEach((b) => b.addEventListener('click', () => openPersonModal(b.dataset.edit)));
  document.querySelectorAll('[data-del]').forEach((b) => b.addEventListener('click', () => deletePerson(b.dataset.del)));
}

async function renderOverview() {
  const stats = await Api.get('/stats');
  document.getElementById('admin-stats').innerHTML = [
    [stats.totalMembers, 'Total members'], [stats.totalGenerations, 'Generations'],
    [stats.totalBranches, 'Branches'], [stats.knownLiving, 'Known living'],
    [stats.knownDeceased, 'Known deceased'], [stats.flaggedForVerification, 'Flagged records'],
  ].map(([n, l]) => `<div class="card stat-card"><div class="stat-num">${n}</div><div class="stat-label">${l}</div></div>`).join('');
}

// --- person modal --------------------------------------------------------
function openPersonModal(id) {
  const person = id ? ALL_PEOPLE.find((p) => p.id === id) : null;
  const root = document.getElementById('person-modal-root');
  const fatherOptions = ALL_PEOPLE.filter((p) => p.id !== id)
    .map((p) => `<option value="${p.id}" ${person && person.fatherId === p.id ? 'selected' : ''}>${escapeHtml(p.fullName)}</option>`).join('');

  root.innerHTML = `
    <div class="modal-backdrop" id="person-modal-backdrop">
      <div class="modal">
        <div class="modal-head"><h3>${person ? 'Edit person' : 'Add person'}</h3><button class="modal-close" id="modal-close">&times;</button></div>
        <form id="person-form">
          <div class="field"><label>Full name *</label><input id="f-fullName" required value="${person ? escapeHtml(person.fullName) : ''}"></div>
          <div class="field"><label>Father</label><select id="f-fatherId"><option value="">— none / root ancestor —</option>${fatherOptions}</select></div>
          <div class="field-row">
            <div class="field"><label>Birth date</label><input id="f-birthDate" placeholder="e.g. 1947 or 1947-03-02" value="${person && person.birthDate ? escapeHtml(person.birthDate) : ''}"></div>
            <div class="field"><label>Death date</label><input id="f-deathDate" placeholder="e.g. 2003-05-11" value="${person && person.deathDate ? escapeHtml(person.deathDate) : ''}"></div>
          </div>
          <div class="field-row">
            <div class="field"><label>Status</label>
              <select id="f-status"><option value="">Unknown</option><option value="alive" ${person && person.status === 'alive' ? 'selected' : ''}>Alive</option><option value="deceased" ${person && person.status === 'deceased' ? 'selected' : ''}>Deceased</option></select>
            </div>
            <div class="field"><label>Generation</label><input id="f-generation" type="number" min="1" value="${person && person.generation ? person.generation : ''}"></div>
          </div>
          <div class="field-row">
            <div class="field"><label>Branch</label><input id="f-branch" value="${person && person.branch ? escapeHtml(person.branch) : ''}"></div>
            <div class="field"><label>Sub-branch</label><input id="f-subBranch" value="${person && person.subBranch ? escapeHtml(person.subBranch) : ''}"></div>
          </div>
          <div class="field"><label>Photo (filename or URL, optional)</label><input id="f-photo" value="${person && person.photo ? escapeHtml(person.photo) : ''}"></div>
          <div class="field"><label>Notes</label><textarea id="f-notes" rows="3">${person && person.notes ? escapeHtml(person.notes) : ''}</textarea></div>
          <div class="field flex gap-8" style="align-items:center;">
            <input id="f-verified" type="checkbox" style="width:auto;" ${!person || person.verified ? 'checked' : ''}>
            <label class="mb-0" for="f-verified" style="margin:0;">Verified (uncheck to flag this record for further review)</label>
          </div>
          <div id="form-error" class="error-text" hidden></div>
          <div class="flex gap-8 mt-16">
            <button class="btn btn-primary" type="submit">${person ? 'Save changes' : 'Add person'}</button>
            <button class="btn" type="button" id="modal-cancel">Cancel</button>
          </div>
        </form>
      </div>
    </div>`;

  const close = () => { root.innerHTML = ''; };
  document.getElementById('modal-close').addEventListener('click', close);
  document.getElementById('modal-cancel').addEventListener('click', close);
  document.getElementById('person-modal-backdrop').addEventListener('click', (e) => { if (e.target.id === 'person-modal-backdrop') close(); });

  document.getElementById('person-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const errEl = document.getElementById('form-error');
    errEl.hidden = true;
    const payload = {
      fullName: document.getElementById('f-fullName').value.trim(),
      fatherId: document.getElementById('f-fatherId').value || null,
      birthDate: document.getElementById('f-birthDate').value.trim() || null,
      deathDate: document.getElementById('f-deathDate').value.trim() || null,
      status: document.getElementById('f-status').value || null,
      generation: document.getElementById('f-generation').value ? Number(document.getElementById('f-generation').value) : null,
      branch: document.getElementById('f-branch').value.trim() || null,
      subBranch: document.getElementById('f-subBranch').value.trim() || null,
      photo: document.getElementById('f-photo').value.trim() || null,
      notes: document.getElementById('f-notes').value.trim() || null,
      verified: document.getElementById('f-verified').checked,
    };
    try {
      if (person) await Api.put('/admin/people/' + person.id, payload);
      else await Api.post('/admin/people', payload);
      close();
      await loadPeople();
      renderPeopleTable();
      toast(person ? 'Person updated.' : 'Person added.');
    } catch (e2) {
      errEl.textContent = e2.message;
      errEl.hidden = false;
    }
  });
}

async function deletePerson(id, cascade) {
  const person = ALL_PEOPLE.find((p) => p.id === id);
  if (!cascade && !confirm(`Delete ${person.fullName}? This cannot be undone.`)) return;
  try {
    await Api.del('/admin/people/' + id + (cascade ? '?cascade=true' : ''));
    await loadPeople();
    renderPeopleTable();
    toast('Deleted.');
  } catch (e) {
    if (e.data && e.data.error === 'HAS_CHILDREN') {
      const names = e.data.children.map((c) => c.fullName).join(', ');
      if (confirm(`${person.fullName} has recorded children (${names}). Delete this person AND all their descendants?`)) {
        deletePerson(id, true);
      }
    } else {
      toast(e.message, true);
    }
  }
}

// --- branches --------------------------------------------------------
async function renderBranches() {
  const { branches } = await Api.get('/branches');
  document.getElementById('admin-branches-tbody').innerHTML = branches.map((b) => `
    <tr>
      <td>${escapeHtml(b.name)}</td>
      <td class="muted">${b.count}</td>
      <td><input data-rename-input="${escapeHtml(b.name)}" placeholder="New name&hellip;" style="max-width:220px;"></td>
      <td><button class="btn btn-sm" data-rename-btn="${escapeHtml(b.name)}">Rename</button></td>
    </tr>`).join('');
  document.querySelectorAll('[data-rename-btn]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const oldName = btn.dataset.renameBtn;
      const input = document.querySelector(`[data-rename-input="${CSS.escape(oldName)}"]`);
      const newName = input.value.trim();
      if (!newName) return;
      if (!confirm(`Rename branch "${oldName}" to "${newName}" for every person currently in it?`)) return;
      const affected = ALL_PEOPLE.filter((p) => (p.branch || 'Unverified Records') === oldName);
      for (const p of affected) {
        await Api.put('/admin/people/' + p.id, { branch: newName });
      }
      await loadPeople();
      renderBranches();
      toast(`Renamed for ${affected.length} record(s).`);
    });
  });
}

// --- import ------------------------------------------------------------
function initImport() {
  document.getElementById('import-file').addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (!file) return;
    if (file.name.endsWith('.csv')) document.getElementById('import-format').value = 'csv';
    const reader = new FileReader();
    reader.onload = () => { document.getElementById('import-text').value = reader.result; };
    reader.readAsText(file);
  });

  document.getElementById('preview-import-btn').addEventListener('click', async () => {
    const content = document.getElementById('import-text').value.trim();
    const format = document.getElementById('import-format').value;
    const out = document.getElementById('import-preview');
    if (!content) { out.innerHTML = '<p class="error-text">Paste or choose a file first.</p>'; return; }
    try {
      const result = await Api.post('/admin/import/preview', { content, format });
      out.innerHTML = `
        <div class="card">
          <p><strong>${result.rowCount}</strong> row(s) parsed.</p>
          ${result.errors.length ? `<p class="import-issue">${result.errors.length} error(s):</p><ul>${result.errors.map((e) => `<li class="import-issue">${escapeHtml(e)}</li>`).join('')}</ul>` : '<p class="muted">No errors found.</p>'}
          ${result.duplicates.length ? `<p class="import-dup">${result.duplicates.length} possible duplicate name(s): ${result.duplicates.map(escapeHtml).join(', ')}</p>` : ''}
          <button class="btn btn-primary mt-16" id="commit-import-btn" ${result.errors.length ? 'disabled' : ''}>Confirm and import ${result.rowCount} record(s)</button>
        </div>`;
      const btn = document.getElementById('commit-import-btn');
      if (btn) btn.addEventListener('click', async () => {
        btn.disabled = true;
        try {
          const res = await Api.post('/admin/import/commit', { content, format });
          toast(`Imported ${res.added} record(s).`);
          out.innerHTML = '';
          document.getElementById('import-text').value = '';
          await loadPeople();
        } catch (e2) {
          toast(e2.message, true);
          btn.disabled = false;
        }
      });
    } catch (e) {
      out.innerHTML = `<p class="error-text">${escapeHtml(e.message)}</p>`;
    }
  });
}

// --- audit ---------------------------------------------------------------
async function renderAudit() {
  const { audit } = await Api.get('/admin/audit');
  document.getElementById('admin-audit-tbody').innerHTML = audit.map((a) => `
    <tr>
      <td class="muted mono" style="font-size:0.78rem;">${new Date(a.timestamp).toLocaleString()}</td>
      <td>${escapeHtml(a.action)}</td>
      <td class="muted">${escapeHtml(a.actor || '')}</td>
      <td class="muted">${a.target ? escapeHtml(NAME_BY_ID.get(a.target) || a.target) : '—'}</td>
      <td class="muted" style="font-size:0.8rem;">${typeof a.after === 'string' ? escapeHtml(a.after) : ''}</td>
    </tr>`).join('');
}

document.addEventListener('DOMContentLoaded', async () => {
  window.ACTIVE_NAV = '/admin';
  await guard();
  await loadPeople();
  renderPeopleTable();
  renderOverview();
  initImport();

  document.querySelectorAll('.admin-tab').forEach((b) => b.addEventListener('click', () => switchTab(b.dataset.tab)));
  document.getElementById('add-person-btn').addEventListener('click', () => openPersonModal(null));
  document.getElementById('admin-search').addEventListener('input', renderPeopleTable);
  document.getElementById('logout-btn').addEventListener('click', async () => {
    await Api.post('/admin/logout');
    window.location.href = '/admin/login';
  });
});
