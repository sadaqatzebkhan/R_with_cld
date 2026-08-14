// chrome.js - shared header/footer + small utilities, no framework needed.

const NAV_LINKS = [
  ['/', 'Home'],
  ['/tree', 'Family Tree'],
  ['/people', 'People'],
  ['/branches', 'Branches'],
  ['/search', 'Search'],
  ['/install', 'Get the App'],
];

function ridgeSvg() {
  return `<svg class="ridge-divider" viewBox="0 0 1200 46" preserveAspectRatio="none" aria-hidden="true">
    <path d="M0 40 L90 14 L170 34 L260 6 L350 30 L450 12 L560 36 L660 10 L760 32 L860 16 L960 38 L1060 8 L1150 28 L1200 18" />
  </svg>`;
}

function brandMark() {
  return `<svg class="brand-mark" viewBox="0 0 32 32" aria-hidden="true">
    <circle cx="16" cy="16" r="14.5" fill="none" stroke="#b8923f" stroke-width="1.4"/>
    <path d="M16 6 L16 26 M9 13 L16 6 L23 13 M11 26 L11 18 L16 13 L21 18 L21 26" fill="none" stroke="#b8923f" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/>
  </svg>`;
}

function renderHeader(active) {
  const el = document.getElementById('app-header');
  if (!el) return;
  el.innerHTML = `
    <header class="site-header">
      <div class="container">
        <a class="brand" href="/">
          ${brandMark()}
          <span class="brand-text">Mazid Khail<small>Family Record</small></span>
        </a>
        <nav class="main-nav" id="main-nav">
          ${NAV_LINKS.map(([href, label]) => `<a href="${href}" class="${active === href ? 'active' : ''}">${label}</a>`).join('')}
          <a href="/admin/login" class="${active === '/admin' ? 'active' : ''}">Admin</a>
        </nav>
        <button class="nav-toggle" id="nav-toggle" aria-label="Toggle navigation" aria-expanded="false">☰</button>
      </div>
    </header>`;
  const toggle = document.getElementById('nav-toggle');
  const nav = document.getElementById('main-nav');
  toggle.addEventListener('click', () => {
    const open = nav.classList.toggle('open');
    toggle.setAttribute('aria-expanded', String(open));
  });
}

function renderFooter() {
  const el = document.getElementById('app-footer');
  if (!el) return;
  el.innerHTML = `
    <footer class="site-footer">
      <div class="container">
        <span>Mazid Khail Family Record &middot; private family archive</span>
        <span>Source: <em>The Great History of Mazid Khail with Sadaqat Zeb Khan</em></span>
      </div>
    </footer>`;
}

function toast(message, isError) {
  const div = document.createElement('div');
  div.className = 'toast' + (isError ? ' error' : '');
  div.textContent = message;
  document.body.appendChild(div);
  setTimeout(() => div.remove(), 3600);
}

function escapeHtml(str) {
  if (str === null || str === undefined) return '';
  return String(str).replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[c]));
}

function fmtDate(d) {
  if (!d) return null;
  return d; // dates are kept as the source wrote them (year-only, full date, etc.)
}

function qs(name) {
  return new URLSearchParams(window.location.search).get(name);
}

function ensurePwaTags() {
  const head = document.head;
  const add = (attrs) => {
    const el = document.createElement(attrs.tag === 'meta' ? 'meta' : 'link');
    delete attrs.tag;
    Object.entries(attrs).forEach(([k, v]) => el.setAttribute(k, v));
    head.appendChild(el);
  };
  if (!document.querySelector('link[rel="manifest"]')) add({ tag: 'link', rel: 'manifest', href: '/manifest.webmanifest' });
  if (!document.querySelector('meta[name="theme-color"]')) add({ tag: 'meta', name: 'theme-color', content: '#1b1a17' });
  if (!document.querySelector('link[rel="apple-touch-icon"]')) add({ tag: 'link', rel: 'apple-touch-icon', href: '/icons/apple-touch-icon.png' });
  if (!document.querySelector('link[rel="icon"]')) add({ tag: 'link', rel: 'icon', href: '/icons/favicon-32.png' });
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('/service-worker.js').catch(() => {});
  }
}

document.addEventListener('DOMContentLoaded', () => {
  renderHeader(window.ACTIVE_NAV || '');
  renderFooter();
  ensurePwaTags();
});
