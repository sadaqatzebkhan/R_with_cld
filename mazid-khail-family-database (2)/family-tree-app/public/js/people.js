// people.js
const PAGE_SIZE = 20;
let ALL_PEOPLE = [];
let FATHER_NAME = new Map();
let currentPage = 1;

function applyFilters() {
  const q = document.getElementById('p-search').value.trim().toLowerCase();
  const branch = document.getElementById('p-branch').value;
  const gen = document.getElementById('p-generation').value;
  let list = ALL_PEOPLE;
  if (q) list = list.filter((p) => p.fullName.toLowerCase().includes(q));
  if (branch) list = list.filter((p) => (p.branch || 'Unverified Records') === branch);
  if (gen) list = list.filter((p) => String(p.generation) === gen);
  return list;
}

function render() {
  const list = applyFilters();
  currentPage = Math.min(currentPage, Math.max(1, Math.ceil(list.length / PAGE_SIZE)));
  const start = (currentPage - 1) * PAGE_SIZE;
  const page = list.slice(start, start + PAGE_SIZE);

  document.getElementById('people-count').textContent = `${list.length} ${list.length === 1 ? 'person' : 'people'} found`;
  document.getElementById('people-empty').hidden = list.length !== 0;
  document.getElementById('people-table-wrap').style.display = list.length === 0 ? 'none' : '';

  document.getElementById('people-tbody').innerHTML = page.map((p) => `
    <tr>
      <td><a href="/person?id=${p.id}" style="text-decoration:none; font-weight:600;">${escapeHtml(p.fullName)}</a></td>
      <td class="muted">${p.fatherId ? escapeHtml(FATHER_NAME.get(p.fatherId) || '') : '<span class="muted">—</span>'}</td>
      <td class="muted">${escapeHtml(p.branch || 'Unverified Records')}</td>
      <td class="muted">${p.generation || '—'}</td>
      <td>${p.status === 'alive' ? '<span class="badge badge-alive">Alive</span>' : p.status === 'deceased' ? '<span class="badge badge-deceased">Deceased</span>' : (!p.verified ? '<span class="badge badge-flag">Unverified</span>' : '<span class="muted">—</span>')}</td>
      <td><a class="btn btn-sm" href="/tree?focus=${p.id}">Locate in tree</a></td>
    </tr>`).join('');

  const totalPages = Math.max(1, Math.ceil(list.length / PAGE_SIZE));
  const pag = document.getElementById('pagination');
  if (totalPages <= 1) { pag.innerHTML = ''; return; }
  let html = `<button class="btn btn-sm" ${currentPage === 1 ? 'disabled' : ''} data-page="${currentPage - 1}">Previous</button>`;
  html += `<span class="muted mono" style="align-self:center; font-size:0.82rem;">Page ${currentPage} of ${totalPages}</span>`;
  html += `<button class="btn btn-sm" ${currentPage === totalPages ? 'disabled' : ''} data-page="${currentPage + 1}">Next</button>`;
  pag.innerHTML = html;
  pag.querySelectorAll('[data-page]').forEach((b) => b.addEventListener('click', () => { currentPage = Number(b.dataset.page); render(); window.scrollTo({ top: 0, behavior: 'smooth' }); }));
}

document.addEventListener('DOMContentLoaded', async () => {
  window.ACTIVE_NAV = '/people';
  try {
    const data = await Api.get('/people');
    ALL_PEOPLE = data.people;
    ALL_PEOPLE.forEach((p) => FATHER_NAME.set(p.id, p.fullName));

    const branches = [...new Set(ALL_PEOPLE.map((p) => p.branch || 'Unverified Records'))].sort();
    document.getElementById('p-branch').innerHTML += branches.map((b) => `<option value="${escapeHtml(b)}">${escapeHtml(b)}</option>`).join('');
    const gens = [...new Set(ALL_PEOPLE.map((p) => p.generation).filter((g) => g != null))].sort((a, b) => a - b);
    document.getElementById('p-generation').innerHTML += gens.map((g) => `<option value="${g}">Generation ${g}</option>`).join('');

    const initialQ = qs('q');
    if (initialQ) document.getElementById('p-search').value = initialQ;

    ['p-search', 'p-branch', 'p-generation'].forEach((id) => {
      document.getElementById(id).addEventListener('input', () => { currentPage = 1; render(); });
    });
    render();
  } catch (e) {
    document.getElementById('people-tbody').innerHTML = `<tr><td colspan="6" class="error-text">Could not load people: ${escapeHtml(e.message)}</td></tr>`;
  }
});
