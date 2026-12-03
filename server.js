'use strict';
/*
 * Domain Summit Asia 2026 · Bangkok trip page.
 * - Sign in with Google (OAuth 2.0 authorization code flow). Only emails in ALLOWED_EMAILS get in.
 * - Signed session cookie, valid 15 days.
 * - Trip data (tickets, hotel, insurance, partner briefs) is uploaded after sign-in and stored in DATA_DIR,
 *   never in this repository.
 * - Checklist ticks and partner meeting status are shared and record who changed them and when.
 * No dependencies: Node 18+ (global fetch).
 */
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

loadDotEnv(path.join(__dirname, '.env'));
const env = process.env;
const PORT = Number(env.PORT || 8870);
const PUBLIC_URL = (env.PUBLIC_URL || `http://localhost:${PORT}`).replace(/\/+$/, '');
const CLIENT_ID = env.GOOGLE_CLIENT_ID || '';
const CLIENT_SECRET = env.GOOGLE_CLIENT_SECRET || '';
const SESSION_SECRET = env.SESSION_SECRET || '';
const ALLOWED = (env.ALLOWED_EMAILS || '').split(',').map((e) => e.trim().toLowerCase()).filter(Boolean);
const DATA_DIR = env.DATA_DIR || path.join(__dirname, 'data');
const TRUST_PROXY = env.TRUST_PROXY === '1';
const SESSION_DAYS = 15;
const SECURE = PUBLIC_URL.startsWith('https://');
const REDIRECT_URI = PUBLIC_URL + '/auth/google/callback';
const PUB = path.join(__dirname, 'public');

if (SESSION_SECRET.length < 32) { console.error('SESSION_SECRET must be at least 32 characters.'); process.exit(1); }
if (!CLIENT_ID || !CLIENT_SECRET) console.warn('GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET are not set: sign-in will not work.');
if (!ALLOWED.length) console.warn('ALLOWED_EMAILS is empty: nobody can sign in.');

/* ───────── Storage (single JSON file, atomic writes) ───────── */
fs.mkdirSync(DATA_DIR, { recursive: true });
const DB_FILE = path.join(DATA_DIR, 'db.json');
let db = { trip: null, checks: {}, met: {}, appt: {}, log: [] };
try { db = Object.assign(db, JSON.parse(fs.readFileSync(DB_FILE, 'utf8'))); } catch (e) { /* first run */ }
function save() {
  const tmp = DB_FILE + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(db));
  fs.renameSync(tmp, DB_FILE);
}

/* ───────── Helpers ───────── */
function loadDotEnv(file) {
  try {
    for (const line of fs.readFileSync(file, 'utf8').split('\n')) {
      const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
      if (m && !(m[1] in process.env)) process.env[m[1]] = m[2].replace(/^['"]|['"]$/g, '');
    }
  } catch (e) { /* no .env */ }
}
const b64u = (buf) => Buffer.from(buf).toString('base64url');
const sign = (v) => crypto.createHmac('sha256', SESSION_SECRET).update(v).digest('base64url');
function safeEq(a, b) { const x = Buffer.from(a), y = Buffer.from(b); return x.length === y.length && crypto.timingSafeEqual(x, y); }
function seal(obj) { const v = b64u(JSON.stringify(obj)); return v + '.' + sign(v); }
function unseal(tok) {
  if (!tok || tok.indexOf('.') < 0) return null;
  const [v, s] = tok.split('.');
  if (!safeEq(s, sign(v))) return null;
  try { const o = JSON.parse(Buffer.from(v, 'base64url').toString()); return o.exp > Date.now() ? o : null; } catch (e) { return null; }
}
function cookies(req) {
  const out = {};
  (req.headers.cookie || '').split(';').forEach((p) => { const i = p.indexOf('='); if (i > 0) out[p.slice(0, i).trim()] = decodeURIComponent(p.slice(i + 1).trim()); });
  return out;
}
function setCookie(name, value, maxAgeSec) {
  return `${name}=${encodeURIComponent(value)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAgeSec}${SECURE ? '; Secure' : ''}`;
}
const BASE_HEADERS = {
  'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY', 'Referrer-Policy': 'same-origin',
  'X-Robots-Tag': 'noindex, nofollow', 'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
};
if (SECURE) BASE_HEADERS['Strict-Transport-Security'] = 'max-age=15552000';
function send(res, code, body, headers) {
  const isObj = typeof body === 'object' && !Buffer.isBuffer(body);
  res.writeHead(code, Object.assign({}, BASE_HEADERS, { 'Content-Type': isObj ? 'application/json; charset=utf-8' : 'text/html; charset=utf-8', 'Cache-Control': 'no-store' }, headers || {}));
  res.end(isObj ? JSON.stringify(body) : body);
}
function redirect(res, to, extra) { res.writeHead(302, Object.assign({}, BASE_HEADERS, { Location: to, 'Cache-Control': 'no-store' }, extra || {})); res.end(); }
function readJson(req, max) {
  return new Promise((resolve, reject) => {
    let n = 0; const chunks = [];
    req.on('data', (c) => { n += c.length; if (n > max) { reject(new Error('Dữ liệu quá lớn.')); req.destroy(); } else chunks.push(c); });
    req.on('end', () => { try { resolve(JSON.parse(Buffer.concat(chunks).toString() || '{}')); } catch (e) { reject(new Error('JSON không hợp lệ.')); } });
    req.on('error', reject);
  });
}
const hits = new Map();
function limited(key, max, windowMs) {
  const now = Date.now(); const a = (hits.get(key) || []).filter((t) => now - t < windowMs); a.push(now); hits.set(key, a); return a.length > max;
}
function clientIp(req) { return (TRUST_PROXY && (req.headers['x-forwarded-for'] || '').split(',')[0].trim()) || req.socket.remoteAddress || ''; }
function currentUser(req) {
  const s = unseal(cookies(req).s26);
  if (!s || !ALLOWED.includes(String(s.e).toLowerCase())) return null; // removing an email from ALLOWED_EMAILS revokes access at once
  return { email: s.e, name: s.n || s.e };
}
function pushLog(user, text) {
  db.log.unshift({ by: user.email, byName: user.name, at: new Date().toISOString(), text });
  db.log = db.log.slice(0, 300);
}
function shortName(u) { return (u.name || u.email).split(/\s+/).slice(-1)[0]; }

/* ───────── Static files ───────── */
const MIME = { '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.js': 'text/javascript; charset=utf-8', '.ico': 'image/x-icon' };
function serveAsset(res, urlPath) {
  const rel = decodeURIComponent(urlPath.replace(/^\/assets\//, ''));
  const file = path.normalize(path.join(PUB, 'assets', rel));
  if (!file.startsWith(path.join(PUB, 'assets') + path.sep)) return send(res, 404, 'Not found');
  fs.readFile(file, (err, buf) => {
    if (err) return send(res, 404, 'Not found');
    res.writeHead(200, Object.assign({}, BASE_HEADERS, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'public, max-age=86400' }));
    res.end(buf);
  });
}
const page = (name) => fs.readFileSync(path.join(PUB, name), 'utf8');

/* ───────── Google sign-in ───────── */
function startLogin(res) {
  const state = b64u(crypto.randomBytes(18)), nonce = b64u(crypto.randomBytes(18));
  const q = new URLSearchParams({
    client_id: CLIENT_ID, redirect_uri: REDIRECT_URI, response_type: 'code', scope: 'openid email profile',
    state, nonce, prompt: 'select_account', access_type: 'online',
  });
  if (ALLOWED.length === 1) q.set('login_hint', ALLOWED[0]);
  redirect(res, 'https://accounts.google.com/o/oauth2/v2/auth?' + q, { 'Set-Cookie': setCookie('s26st', seal({ state, nonce, exp: Date.now() + 10 * 60e3 }), 600) });
}
async function finishLogin(req, res, url) {
  const back = (code) => redirect(res, '/login?e=' + code, { 'Set-Cookie': setCookie('s26st', '', 0) });
  const st = unseal(cookies(req).s26st);
  const code = url.searchParams.get('code'), state = url.searchParams.get('state');
  if (url.searchParams.get('error')) return back('cancelled');
  if (!st || !code || !state || !safeEq(state, st.state)) return back('state');
  let tok;
  try {
    const r = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ code, client_id: CLIENT_ID, client_secret: CLIENT_SECRET, redirect_uri: REDIRECT_URI, grant_type: 'authorization_code' }),
    });
    tok = await r.json();
    if (!r.ok || !tok.id_token) throw new Error(tok.error_description || tok.error || 'token');
  } catch (e) { console.error('google token exchange failed:', e.message); return back('google'); }
  // The ID token comes straight from Google's token endpoint over TLS, so its claims can be trusted after these checks.
  let c;
  try { c = JSON.parse(Buffer.from(tok.id_token.split('.')[1], 'base64url').toString()); } catch (e) { return back('google'); }
  const email = String(c.email || '').toLowerCase();
  if (!['https://accounts.google.com', 'accounts.google.com'].includes(c.iss) || c.aud !== CLIENT_ID || c.exp * 1000 < Date.now() || c.nonce !== st.nonce) return back('google');
  if (c.email_verified !== true || !ALLOWED.includes(email)) { console.warn('sign-in refused for', email); return redirect(res, '/login?e=denied&who=' + encodeURIComponent(email), { 'Set-Cookie': setCookie('s26st', '', 0) }); }
  const sess = seal({ e: email, n: c.name || email, exp: Date.now() + SESSION_DAYS * 864e5 });
  pushLog({ email, name: c.name || email }, 'đăng nhập');
  save();
  res.writeHead(302, Object.assign({}, BASE_HEADERS, { Location: '/', 'Cache-Control': 'no-store', 'Set-Cookie': [setCookie('s26', sess, SESSION_DAYS * 86400), setCookie('s26st', '', 0)] }));
  res.end();
}

/* ───────── API ───────── */
function stateFor() { return { checks: db.checks, met: db.met, appt: db.appt, log: db.log.slice(0, 60) }; }
function validTrip(t) {
  return t && typeof t === 'object' && t.TRIP && Array.isArray(t.DAYS) && Array.isArray(t.CHECK) && Array.isArray(t.CALLS) && t.DIRS && typeof t.DIRS === 'object';
}
function checkLabel(id) {
  for (const g of (db.trip && db.trip.CHECK) || []) for (const c of g[1]) if (c[0] === id) return c[1];
  return null;
}
function partnerName(key) { const p = ((db.trip && db.trip.PARTNERS) || []).find((x) => x.key === key); return p ? p.company : null; }

async function handleApi(req, res, url, user) {
  const p = url.pathname;
  if (req.method === 'POST') {
    // Same-origin JSON only (CSRF guard on top of SameSite=Lax cookies).
    if (req.headers['x-trip'] !== '1') return send(res, 403, { error: 'Yêu cầu không hợp lệ.' });
    const origin = req.headers.origin;
    if (origin && origin !== PUBLIC_URL) return send(res, 403, { error: 'Sai nguồn yêu cầu.' });
    if (limited('w:' + user.email, 120, 60e3)) return send(res, 429, { error: 'Thao tác quá nhanh, thử lại sau.' });
  }
  if (p === '/api/me' && req.method === 'GET') return send(res, 200, { email: user.email, name: user.name, sessionDays: SESSION_DAYS });
  if (p === '/api/data' && req.method === 'GET') return db.trip ? send(res, 200, db.trip) : send(res, 404, { error: 'Chưa có dữ liệu chuyến đi.' });
  if (p === '/api/data' && req.method === 'POST') {
    const t = await readJson(req, 3e6);
    if (!validTrip(t)) return send(res, 400, { error: 'File không đúng cấu trúc trip-data.json.' });
    db.trip = t; pushLog(user, 'cập nhật dữ liệu chuyến đi'); save();
    return send(res, 200, { ok: true });
  }
  if (p === '/api/state' && req.method === 'GET') return send(res, 200, stateFor());
  if (p === '/api/check' && req.method === 'POST') {
    const b = await readJson(req, 4e3);
    const label = checkLabel(String(b.id || ''));
    if (!label) return send(res, 404, { error: 'Không tìm thấy mục checklist.' });
    db.checks[b.id] = { done: !!b.done, by: user.email, byName: shortName(user), at: new Date().toISOString() };
    pushLog(user, (b.done ? 'tích ✓ ' : 'bỏ tích ') + '“' + label + '”'); save();
    return send(res, 200, stateFor());
  }
  if (p === '/api/appt' && req.method === 'POST') {
    const b = await readJson(req, 4e3);
    const m = ((db.trip && db.trip.MEETINGS) || []).find((x) => x.id === String(b.id || ''));
    const LABEL = { '': 'xoá trạng thái', sent: 'đã gửi email hẹn', confirmed: 'đã xác nhận lịch', met: 'đã gặp', skip: 'bỏ buổi hẹn' };
    if (!m || !(b.status in LABEL)) return send(res, 400, { error: 'Dữ liệu không hợp lệ.' });
    db.appt[m.id] = { status: b.status, by: user.email, byName: shortName(user), at: new Date().toISOString() };
    pushLog(user, LABEL[b.status] + ': ' + m.partner + ' (' + m.start + ')'); save();
    return send(res, 200, stateFor());
  }
  if (p === '/api/met' && req.method === 'POST') {
    const b = await readJson(req, 4e3);
    const name = partnerName(String(b.key || ''));
    if (!name || !['', 'y', 'n'].includes(b.v)) return send(res, 400, { error: 'Dữ liệu không hợp lệ.' });
    db.met[b.key] = { v: b.v, by: user.email, byName: shortName(user), at: new Date().toISOString() };
    pushLog(user, (b.v === 'y' ? 'đã gặp ' : b.v === 'n' ? 'chưa gặp được ' : 'bỏ trạng thái gặp ') + name); save();
    return send(res, 200, stateFor());
  }
  return send(res, 404, { error: 'Không tìm thấy.' });
}

/* ───────── Router ───────── */
const LOGIN_ERRORS = {
  denied: 'Email <b>%s</b> không có quyền truy cập trang này. Hãy đăng nhập bằng email đã được cấp quyền.',
  state: 'Phiên đăng nhập đã hết hạn, vui lòng thử lại.', google: 'Google chưa xác nhận được tài khoản, vui lòng thử lại.', cancelled: 'Bạn đã huỷ đăng nhập.',
};
const escHtml = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, PUBLIC_URL);
  const p = url.pathname;
  try {
    if (p.startsWith('/assets/')) return serveAsset(res, p);
    if (p === '/healthz') return send(res, 200, { ok: true });
    if (p === '/robots.txt') { res.writeHead(200, { 'Content-Type': 'text/plain' }); return res.end('User-agent: *\nDisallow: /\n'); }
    if (p === '/login') {
      if (currentUser(req)) return redirect(res, '/');
      const e = url.searchParams.get('e');
      const msg = e && LOGIN_ERRORS[e] ? LOGIN_ERRORS[e].replace('%s', escHtml(url.searchParams.get('who') || '')) : '';
      return send(res, 200, page('login.html').replace('<!--MSG-->', msg ? '<p class="err">' + msg + '</p>' : ''));
    }
    if (p === '/auth/google') {
      if (limited('l:' + clientIp(req), 20, 10 * 60e3)) return send(res, 429, 'Quá nhiều lần thử, đợi vài phút.');
      return startLogin(res);
    }
    if (p === '/auth/google/callback') return await finishLogin(req, res, url);
    if (p === '/logout') return redirect(res, '/login', { 'Set-Cookie': setCookie('s26', '', 0) });

    const user = currentUser(req);
    if (p.startsWith('/api/')) {
      if (!user) return send(res, 401, { error: 'Chưa đăng nhập.' });
      return await handleApi(req, res, url, user);
    }
    if (p === '/' || p === '/index.html') return user ? send(res, 200, page('app.html')) : redirect(res, '/login');
    return send(res, 404, 'Not found');
  } catch (e) {
    console.error(e);
    if (!res.headersSent) send(res, p.startsWith('/api/') ? 400 : 500, p.startsWith('/api/') ? { error: e.message } : 'Lỗi máy chủ');
  }
});
server.listen(PORT, () => console.log(`summit-2026 on ${PUBLIC_URL} (port ${PORT}) · allowed: ${ALLOWED.length} email(s) · session ${SESSION_DAYS} days`));
