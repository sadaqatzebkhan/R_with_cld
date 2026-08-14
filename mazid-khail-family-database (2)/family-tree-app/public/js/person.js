// person.js
function field(label, value) {
  if (value === null || value === undefined || value === '') return '';
  return `<div class="field" style="margin-bottom:14px;"><label style="margin-bottom:2px;">${label}</label><div>${value}</div></div>`;
}

function personChip(p) {
  return `<a class="btn btn-sm" href="/person?id=${p.id}">${escapeHtml(p.fullName)}</a>`;
}

async function render() {
  const id = qs('id');
  const wrap = document.getElementById('profile-content');
  if (!id) { wrap.innerHTML = '<p class="error-text">No person specified.</p>'; return; }
  try {
    const p = await Api.get('/people/' + id);
    document.title = p.fullName + ' — Mazid Khail';
    document.getElementById('breadcrumb-branch').innerHTML = p.branch ? `/ <a href="/branches">Branches</a> / ${escapeHtml(p.branch)}` : '';

    const statusBadge = p.status === 'alive' ? '<span class="badge badge-alive">Alive</span>'
      : p.status === 'deceased' ? '<span class="badge badge-deceased">Deceased</span>' : '';
    const flagBadge = !p.verified ? '<span class="badge badge-flag">Needs admin verification</span>' : '';

    wrap.innerHTML = `
      <div class="grid-2" style="grid-template-columns: 220px 1fr; gap:32px; align-items:start;">
        <div>
          <div class="card" style="text-align:center; padding:28px 16px;">
            ${p.photo ? `<img src="/uploads/${escapeHtml(p.photo)}" alt="${escapeHtml(p.fullName)}" style="width:120px;height:120px;object-fit:cover;border-radius:50%;margin:0 auto 14px;border:2px solid var(--brass);" onerror="this.style.display='none'">`
              : `<div style="width:120px;height:120px;border-radius:50%;margin:0 auto 14px;background:rgba(184,146,63,0.12);border:1px dashed var(--brass);display:flex;align-items:center;justify-content:center;font-family:var(--font-display);font-size:2rem;color:var(--brass-light);">${escapeHtml(p.fullName[0] || '?')}</div>`}
            <div class="flex gap-8" style="justify-content:center; flex-wrap:wrap;">${statusBadge}${flagBadge}</div>
          </div>
          <a class="btn mt-16" style="width:100%; justify-content:center;" href="/tree?focus=${p.id}">View in tree</a>
        </div>

        <div>
          <div class="eyebrow">${p.branch ? escapeHtml(p.branch) : 'Unverified Records'}${p.subBranch ? ' · ' + escapeHtml(p.subBranch) : ''}</div>
          <h1>${escapeHtml(p.fullName)}</h1>

          ${field('Father', p.father ? personChip(p.father) : null)}
          ${field('Birth', p.birthDate)}
          ${field('Death', p.deathDate)}
          ${field('Generation', p.generation)}
          ${field('Notes', p.notes ? `<span class="muted">${escapeHtml(p.notes)}</span>` : null)}

          ${p.ancestors && p.ancestors.length ? `
            <div class="field">
              <label>Ancestor line</label>
              <div class="flex gap-8" style="flex-wrap:wrap;">${p.ancestors.map(personChip).join('<span class="muted">→</span>')}</div>
            </div>` : ''}

          ${p.siblings && p.siblings.length ? `
            <div class="field">
              <label>Siblings (${p.siblings.length})</label>
              <div class="flex gap-8" style="flex-wrap:wrap;">${p.siblings.map(personChip).join('')}</div>
            </div>` : ''}

          ${p.children && p.children.length ? `
            <div class="field">
              <label>Children (${p.children.length})</label>
              <div class="flex gap-8" style="flex-wrap:wrap;">${p.children.map(personChip).join('')}</div>
            </div>` : ''}

          ${p.descendantCount ? `<p class="muted mono" style="font-size:0.8rem;">${p.descendantCount} total descendant(s) recorded.</p>` : ''}
        </div>
      </div>`;
  } catch (e) {
    wrap.innerHTML = `<div class="empty-state"><h3>Person not found</h3><p>${escapeHtml(e.message)}</p><a class="btn" href="/people">Back to People</a></div>`;
  }
}

document.addEventListener('DOMContentLoaded', render);
