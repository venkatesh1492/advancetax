/* Storage: desktop mode (local server writes to disk) or browser mode (localStorage). */
(function (G) {
'use strict';
const LS_DATA = 'svtvp_advtax_data_v2', LS_LOG = 'svtvp_advtax_log_v2', LOG_CAP = 20000;
const S = { mode: 'browser', data: { settings: {}, clients: [] }, info: {}, _dl: null };

const HDR = { 'X-AdvTax': '1' };
async function j(url, opt) { opt = opt || {}; opt.headers = Object.assign({}, HDR, opt.headers || {}); const r = await fetch(url, opt); if (!r.ok) throw new Error(url + ' ' + r.status); const ct = r.headers.get('content-type') || ''; return ct.includes('json') ? r.json() : r.text(); }
const lsGet = (k, d) => { try { const x = localStorage.getItem(k); return x ? JSON.parse(x) : d; } catch (e) { return d; } };
const lsSet = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } };

S.init = async function () {
  const local = ['127.0.0.1','localhost'].includes(location.hostname);
  if (local) try {
    const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 1200);
    const p = await fetch('api/ping', { signal: ctl.signal, headers: HDR }); clearTimeout(t);
    if (p.ok) { const info = await p.json(); if (info && info.app === 'svtvp-advtax') { S.mode = 'desktop'; S.info = info; } }
  } catch (e) { /* browser mode */ }
  if (S.mode === 'desktop') {
    const d = await j('api/data'); S.data = { settings: d.settings || {}, clients: d.clients || [], draft: d.draft || null };
    setInterval(() => fetch('api/ping', { headers: HDR }).catch(() => {}), 5000);
  } else {
    S.data = lsGet(LS_DATA, { settings: {}, clients: [] });
    if (G.claude && G.claude.use) G.claude.use('downloads').then(x => { S._dl = x; }).catch(() => {});
  }
  if (!Array.isArray(S.data.clients)) S.data.clients = [];
  if (!S.data.settings || typeof S.data.settings !== 'object') S.data.settings = {};
  return S;
};

S.save = async function () {
  const body = { settings: S.data.settings, clients: S.data.clients, draft: S.data.draft || null };
  if (S.mode === 'desktop') { await j('api/data', { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }); return true; }
  if (!lsSet(LS_DATA, body)) throw new Error('This browser refused to store data (storage full or blocked). Export a backup.');
  return true;
};

S.log = async function (entry) {
  const e = { ts: new Date().toISOString(), ...entry };
  if (S.mode === 'desktop') { try { await j('api/log', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(e) }); } catch (x) {} return e; }
  const L = lsGet(LS_LOG, []); L.push(e); while (L.length > LOG_CAP) L.shift(); lsSet(LS_LOG, L); return e;
};
S.getLog = async function () { if (S.mode === 'desktop') { try { return await j('api/log'); } catch (e) { return []; } } return lsGet(LS_LOG, []); };
S.clearLog = async function () { if (S.mode === 'desktop') return j('api/log', { method: 'DELETE' }); lsSet(LS_LOG, []); };

S.canDownload = () => S.mode === 'desktop' || !!S._dl || !(G.claude && G.claude.use);
S.saveFile = async function (name, blob, kind, dir) {
  if (S.mode === 'desktop') {
    const r = await j('api/file?kind=' + encodeURIComponent(kind || 'pdf') + '&name=' + encodeURIComponent(name) + (dir ? '&dir=' + encodeURIComponent(dir) : ''), { method: 'POST', body: blob });
    return { saved: true, path: r.path };
  }
  if (S._dl) { await S._dl.save({ filename: name, data: blob }); return { saved: true }; }
  if (G.claude && G.claude.use) { const dl = await G.claude.use('downloads').catch(() => null); if (dl) { S._dl = dl; await dl.save({ filename: name, data: blob }); return { saved: true }; } throw { code: 'unavailable' }; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 4000);
  return { saved: true };
};
S.open = async function (what, path) { if (S.mode !== 'desktop') return false; await j('api/open', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ what, path }) }); return true; };

S.exportBackup = async function () { return JSON.stringify({ app: 'svtvp-advtax', version: 2, exported: new Date().toISOString(), settings: S.data.settings, clients: S.data.clients, log: await S.getLog() }, null, 1); };
S.importBackup = async function (text, mode) {
  const b = JSON.parse(text); if (!b || b.app !== 'svtvp-advtax') throw new Error('Not a backup file from this app.');
  if (mode === 'replace') { S.data.settings = b.settings || {}; S.data.clients = b.clients || []; }
  else { const ids = new Set(S.data.clients.map(c => c.id)); for (const c of b.clients || []) if (!ids.has(c.id)) S.data.clients.push(c); }
  await S.save(); return (b.clients || []).length;
};
G.Store = S;
})(window);
