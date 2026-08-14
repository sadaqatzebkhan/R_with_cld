// api.js - thin fetch wrapper
const Api = {
  async get(path) {
    const res = await fetch('/api' + path);
    if (!res.ok) throw await Api._err(res);
    return res.json();
  },
  async post(path, body) {
    const res = await fetch('/api' + path, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body || {}),
    });
    if (!res.ok) throw await Api._err(res);
    return res.json();
  },
  async put(path, body) {
    const res = await fetch('/api' + path, {
      method: 'PUT', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body || {}),
    });
    if (!res.ok) throw await Api._err(res);
    return res.json();
  },
  async del(path) {
    const res = await fetch('/api' + path, { method: 'DELETE' });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) { const e = new Error(data.message || data.error || 'Request failed'); e.data = data; e.status = res.status; throw e; }
    return data;
  },
  async _err(res) {
    const data = await res.json().catch(() => ({}));
    const e = new Error(data.message || data.error || ('Request failed (' + res.status + ')'));
    e.status = res.status; e.data = data;
    return e;
  },
};
