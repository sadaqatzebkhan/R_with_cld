// tree.js
let TREE_DATA = [];
let FLAT_BY_ID = new Map();
let CURRENT_STYLE = 'hierarchical';

function flattenTree(nodes, out) {
  for (const n of nodes) {
    out.set(n.id, n);
    if (n.children && n.children.length) flattenTree(n.children, out);
  }
  return out;
}

function metaLine(n) {
  const bits = [];
  if (n.generation) bits.push('Gen ' + n.generation);
  if (n.branch) bits.push(n.branch);
  return bits.join(' · ');
}

// ---------------------------------------------------------------------
// Style switching
// ---------------------------------------------------------------------
function setStyle(style) {
  CURRENT_STYLE = style;
  document.querySelectorAll('.tree-style-btn').forEach((b) => {
    const active = b.dataset.style === style;
    b.classList.toggle('active', active);
    b.setAttribute('aria-selected', String(active));
  });
  document.getElementById('hierarchical-view').hidden = style !== 'hierarchical';
  document.getElementById('interactive-view').hidden = style !== 'interactive';
  document.getElementById('hierarchical-controls').style.display = style === 'hierarchical' ? 'flex' : 'none';
  document.getElementById('interactive-controls').style.display = style === 'interactive' ? 'flex' : 'none';
  if (style === 'interactive' && !window._svgInitDone) {
    initInteractive();
  }
}

// ---------------------------------------------------------------------
// Style 1: traditional hierarchical tree
// ---------------------------------------------------------------------
function renderHierNode(node) {
  const hasChildren = node.children && node.children.length > 0;
  const flagged = !node.verified;
  return `
    <li data-id="${node.id}">
      <div class="hier-node ${flagged ? 'flagged' : ''}" data-id="${node.id}" tabindex="0" role="button">
        ${hasChildren ? `<button class="hier-toggle" data-toggle="${node.id}" aria-label="Toggle children">−</button>` : '<span style="width:18px;display:inline-block;"></span>'}
        <span>
          <span class="hier-name">${escapeHtml(node.fullName)}</span>
          <div class="hier-meta">${metaLine(node) || (flagged ? 'Needs verification' : '')}</div>
        </span>
      </div>
      ${hasChildren ? `<ul class="hier-children" data-parent="${node.id}">${node.children.map(renderHierNode).join('')}</ul>` : ''}
    </li>`;
}

function renderHierarchical() {
  const root = document.getElementById('hier-tree');
  root.innerHTML = `<ul>${TREE_DATA.map(renderHierNode).join('')}</ul>`;
  root.addEventListener('click', (e) => {
    const toggleBtn = e.target.closest('[data-toggle]');
    if (toggleBtn) {
      const ul = root.querySelector(`ul[data-parent="${toggleBtn.dataset.toggle}"]`);
      const collapsed = ul.classList.toggle('collapsed');
      toggleBtn.textContent = collapsed ? '+' : '−';
      return;
    }
    const node = e.target.closest('.hier-node');
    if (node) openSidePanel(node.dataset.id);
  });
}

function expandAll(collapse) {
  document.querySelectorAll('#hier-tree .hier-children').forEach((ul) => ul.classList.toggle('collapsed', collapse));
  document.querySelectorAll('#hier-tree .hier-toggle').forEach((b) => b.textContent = collapse ? '+' : '−');
}

function revealPathTo(id) {
  const path = [];
  let cur = FLAT_BY_ID.get(id);
  while (cur) { path.push(cur.id); cur = cur.fatherId ? FLAT_BY_ID.get(cur.fatherId) : null; }
  path.forEach((pid) => {
    const ul = document.querySelector(`#hier-tree ul[data-parent="${pid}"]`);
    if (ul) {
      ul.classList.remove('collapsed');
      const btn = document.querySelector(`[data-toggle="${pid}"]`);
      if (btn) btn.textContent = '−';
    }
  });
  const el = document.querySelector(`#hier-tree .hier-node[data-id="${id}"]`);
  if (el) {
    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    document.querySelectorAll('.hier-node.highlight').forEach((n) => n.classList.remove('highlight'));
    el.classList.add('highlight');
  }
}

// ---------------------------------------------------------------------
// Style 2: interactive SVG pan/zoom tree
// ---------------------------------------------------------------------
const SPACING_X = 190;
const SPACING_Y = 130;
const NODE_W = 158;
const NODE_H = 50;

let view = { x: 0, y: 0, scale: 1 };
let selectedId = null;
let allNodesLaid = [];
let allLinks = [];

function layoutTree() {
  let leafCounter = 0;
  allNodesLaid = [];
  allLinks = [];

  function visit(node, depth) {
    allNodesLaid.push(node);
    if (!node.children || !node.children.length) {
      node._x = leafCounter * SPACING_X;
      leafCounter++;
    } else {
      node.children.forEach((c) => { visit(c, depth + 1); allLinks.push([node, c]); });
      const first = node.children[0]._x, last = node.children[node.children.length - 1]._x;
      node._x = (first + last) / 2;
    }
    node._y = depth * SPACING_Y;
  }
  TREE_DATA.forEach((root) => { visit(root, 0); leafCounter += 1; });
}

function pathBetween(a, b) {
  const x1 = a._x + NODE_W / 2, y1 = a._y + NODE_H;
  const x2 = b._x + NODE_W / 2, y2 = b._y;
  const midY = (y1 + y2) / 2;
  return `M ${x1} ${y1} C ${x1} ${midY}, ${x2} ${midY}, ${x2} ${y2}`;
}

function ancestorIds(id) {
  const set = new Set();
  let cur = FLAT_BY_ID.get(id);
  while (cur && cur.fatherId) { set.add(cur.fatherId); cur = FLAT_BY_ID.get(cur.fatherId); }
  return set;
}
function descendantIds(id) {
  const set = new Set();
  const node = FLAT_BY_ID.get(id);
  const stack = node && node.children ? [...node.children] : [];
  while (stack.length) { const n = stack.shift(); set.add(n.id); if (n.children) stack.push(...n.children); }
  return set;
}

function renderInteractive() {
  const svg = document.getElementById('interactive-svg');
  const ancestors = selectedId ? ancestorIds(selectedId) : new Set();
  const descendants = selectedId ? descendantIds(selectedId) : new Set();

  const linksHtml = allLinks.map(([p, c]) => {
    const onPath = selectedId && (ancestors.has(c.id) || descendants.has(c.id) || c.id === selectedId || p.id === selectedId) &&
      (ancestors.has(p.id) || descendants.has(p.id) || p.id === selectedId || c.id === selectedId);
    return `<path class="svg-link ${onPath ? 'on-path' : ''}" d="${pathBetween(p, c)}"></path>`;
  }).join('');

  const nodesHtml = allNodesLaid.map((n) => {
    let cls = 'svg-node-card';
    if (n.id === selectedId) cls += ' selected';
    else if (ancestors.has(n.id)) cls += ' ancestor';
    else if (descendants.has(n.id)) cls += ' descendant';
    if (!n.verified) cls += ' flagged';
    const name = n.fullName.length > 20 ? n.fullName.slice(0, 19) + '…' : n.fullName;
    return `
      <g class="svg-node" data-id="${n.id}" transform="translate(${n._x},${n._y})" tabindex="0" role="button" aria-label="${escapeHtml(n.fullName)}">
        <rect class="${cls}" width="${NODE_W}" height="${NODE_H}" rx="8"></rect>
        <text class="svg-node-text" x="12" y="20">${escapeHtml(name)}</text>
        <text class="svg-node-meta" x="12" y="36">${escapeHtml(metaLine(n) || (n.verified ? '' : 'needs verification'))}</text>
      </g>`;
  }).join('');

  svg.innerHTML = `<g id="zoom-layer">${linksHtml}${nodesHtml}</g>`;
  applyTransform();

  svg.querySelectorAll('.svg-node').forEach((g) => {
    g.addEventListener('click', () => { selectedId = g.dataset.id; renderInteractive(); openSidePanel(g.dataset.id); });
  });
}

function applyTransform() {
  const layer = document.getElementById('zoom-layer');
  if (layer) layer.setAttribute('transform', `translate(${view.x},${view.y}) scale(${view.scale})`);
}

function fitToScreen() {
  const stage = document.getElementById('interactive-stage');
  if (!allNodesLaid.length) return;
  const xs = allNodesLaid.map((n) => n._x), ys = allNodesLaid.map((n) => n._y);
  const minX = Math.min(...xs) - 40, maxX = Math.max(...xs) + NODE_W + 40;
  const minY = Math.min(...ys) - 40, maxY = Math.max(...ys) + NODE_H + 40;
  const w = stage.clientWidth, h = stage.clientHeight;
  const scale = Math.min(w / (maxX - minX), h / (maxY - minY), 1.4);
  view = { scale, x: (w - (maxX - minX) * scale) / 2 - minX * scale, y: 40 * scale - minY * scale };
  applyTransform();
}

function zoomBy(factor, cx, cy) {
  const stage = document.getElementById('interactive-stage');
  const rect = stage.getBoundingClientRect();
  const px = cx !== undefined ? cx - rect.left : rect.width / 2;
  const py = cy !== undefined ? cy - rect.top : rect.height / 2;
  const newScale = Math.min(3.2, Math.max(0.12, view.scale * factor));
  const ratio = newScale / view.scale;
  view.x = px - (px - view.x) * ratio;
  view.y = py - (py - view.y) * ratio;
  view.scale = newScale;
  applyTransform();
}

function initInteractive() {
  window._svgInitDone = true;
  layoutTree();
  renderInteractive();
  fitToScreen();

  const stage = document.getElementById('interactive-stage');
  const svg = document.getElementById('interactive-svg');
  let dragging = false, lastX = 0, lastY = 0;
  const pointers = new Map();

  stage.addEventListener('pointerdown', (e) => {
    stage.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size === 1) { dragging = true; lastX = e.clientX; lastY = e.clientY; stage.classList.add('dragging'); }
  });
  stage.addEventListener('pointermove', (e) => {
    if (!pointers.has(e.pointerId)) return;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size === 2) {
      const pts = [...pointers.values()];
      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      if (stage._pinchDist) {
        const factor = dist / stage._pinchDist;
        const cx = (pts[0].x + pts[1].x) / 2, cy = (pts[0].y + pts[1].y) / 2;
        zoomBy(factor, cx, cy);
      }
      stage._pinchDist = dist;
    } else if (dragging) {
      view.x += e.clientX - lastX;
      view.y += e.clientY - lastY;
      lastX = e.clientX; lastY = e.clientY;
      applyTransform();
    }
  });
  function endPointer(e) {
    pointers.delete(e.pointerId);
    if (pointers.size < 2) stage._pinchDist = null;
    if (pointers.size === 0) { dragging = false; stage.classList.remove('dragging'); }
  }
  stage.addEventListener('pointerup', endPointer);
  stage.addEventListener('pointercancel', endPointer);
  stage.addEventListener('wheel', (e) => {
    e.preventDefault();
    zoomBy(e.deltaY < 0 ? 1.12 : 0.89, e.clientX, e.clientY);
  }, { passive: false });

  document.getElementById('zoom-in').addEventListener('click', () => zoomBy(1.25));
  document.getElementById('zoom-out').addEventListener('click', () => zoomBy(0.8));
  document.getElementById('fit-screen').addEventListener('click', fitToScreen);
  document.getElementById('reset-view').addEventListener('click', () => { selectedId = null; fitToScreen(); renderInteractive(); });
  document.getElementById('fullscreen-toggle').addEventListener('click', () => {
    if (document.fullscreenElement) document.exitFullscreen();
    else stage.requestFullscreen().catch(() => {});
  });
}

function focusNodeInteractive(id) {
  selectedId = id;
  const node = FLAT_BY_ID.get(id);
  if (!node) return;
  const stage = document.getElementById('interactive-stage');
  const cx = stage.clientWidth / 2, cy = stage.clientHeight / 2;
  view.x = cx - (node._x + NODE_W / 2) * view.scale;
  view.y = cy - (node._y + NODE_H / 2) * view.scale;
  applyTransform();
  renderInteractive();
}

// ---------------------------------------------------------------------
// Side panel (person quick view)
// ---------------------------------------------------------------------
async function openSidePanel(id) {
  const panel = document.getElementById('tree-side-panel');
  const content = document.getElementById('side-panel-content');
  panel.hidden = false;
  content.innerHTML = '<p class="muted">Loading…</p>';
  try {
    const p = await Api.get('/people/' + id);
    content.innerHTML = `
      <div class="eyebrow">${p.branch ? escapeHtml(p.branch) : 'Unverified Records'}</div>
      <h3>${escapeHtml(p.fullName)}</h3>
      ${!p.verified ? '<span class="badge badge-flag">Needs verification</span>' : ''}
      ${p.status === 'alive' ? '<span class="badge badge-alive">Alive</span>' : ''}
      ${p.status === 'deceased' ? '<span class="badge badge-deceased">Deceased</span>' : ''}
      <div class="mt-16">
        ${p.father ? `<p><strong>Father:</strong> <a href="/person?id=${p.father.id}">${escapeHtml(p.father.fullName)}</a></p>` : ''}
        ${p.birthDate ? `<p><strong>Birth:</strong> ${escapeHtml(p.birthDate)}</p>` : ''}
        ${p.deathDate ? `<p><strong>Death:</strong> ${escapeHtml(p.deathDate)}</p>` : ''}
        ${p.children.length ? `<p><strong>Children:</strong> ${p.children.length}</p>` : ''}
        ${p.notes ? `<p class="muted" style="font-size:0.85rem;">${escapeHtml(p.notes)}</p>` : ''}
      </div>
      <div class="flex gap-8 mt-16" style="flex-wrap:wrap;">
        <a class="btn btn-sm btn-primary" href="/person?id=${p.id}">Open full profile</a>
        ${p.father ? `<button class="btn btn-sm" data-focus="${p.father.id}">View father</button>` : ''}
      </div>`;
    content.querySelectorAll('[data-focus]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (CURRENT_STYLE === 'interactive') focusNodeInteractive(btn.dataset.focus);
        else revealPathTo(btn.dataset.focus);
        openSidePanel(btn.dataset.focus);
      });
    });
  } catch (e) {
    content.innerHTML = `<p class="error-text">Could not load this person.</p>`;
  }
}

// ---------------------------------------------------------------------
// Search
// ---------------------------------------------------------------------
function initSearch() {
  const input = document.getElementById('tree-search');
  const panel = document.getElementById('tree-search-results');
  input.addEventListener('input', () => {
    const q = input.value.trim().toLowerCase();
    if (!q) { panel.hidden = true; return; }
    const matches = [...FLAT_BY_ID.values()].filter((n) => n.fullName.toLowerCase().includes(q)).slice(0, 8);
    if (!matches.length) { panel.innerHTML = '<a class="muted" style="pointer-events:none;">No matches</a>'; panel.hidden = false; return; }
    panel.innerHTML = matches.map((m) => `<a href="#" data-id="${m.id}">${escapeHtml(m.fullName)} <span class="muted mono" style="font-size:0.75rem;">${metaLine(m) || ''}</span></a>`).join('');
    panel.hidden = false;
  });
  panel.addEventListener('click', (e) => {
    const a = e.target.closest('a[data-id]');
    if (!a) return;
    e.preventDefault();
    panel.hidden = true;
    input.value = '';
    if (CURRENT_STYLE === 'interactive') focusNodeInteractive(a.dataset.id);
    else revealPathTo(a.dataset.id);
    openSidePanel(a.dataset.id);
  });
  document.addEventListener('click', (e) => {
    if (!e.target.closest('.search-box') && !e.target.closest('.search-results-panel')) panel.hidden = true;
  });
}

// ---------------------------------------------------------------------
document.addEventListener('DOMContentLoaded', async () => {
  window.ACTIVE_NAV = '/tree';
  try {
    const data = await Api.get('/tree');
    TREE_DATA = data.tree;
    FLAT_BY_ID = flattenTree(TREE_DATA, new Map());
    renderHierarchical();
    initSearch();

    document.querySelectorAll('.tree-style-btn').forEach((b) => b.addEventListener('click', () => setStyle(b.dataset.style)));
    document.getElementById('expand-all').addEventListener('click', () => expandAll(false));
    document.getElementById('collapse-all').addEventListener('click', () => expandAll(true));
    document.getElementById('side-panel-close').addEventListener('click', () => { document.getElementById('tree-side-panel').hidden = true; });

    const focusId = qs('focus');
    if (focusId) { revealPathTo(focusId); openSidePanel(focusId); }
  } catch (e) {
    document.getElementById('hier-tree').innerHTML = `<p class="error-text">Could not load the family tree: ${escapeHtml(e.message)}</p>`;
  }
});
