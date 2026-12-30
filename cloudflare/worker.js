/*
 * DRAKENSTEEL on Cloudflare Workers.
 *
 * The forge itself is static files (served from the assets folder). This small
 * Worker adds four things on the same address:
 *
 *   /api/health          what this server offers (the pages check it before using it)
 *   /mqtt/<room>         the table's own relay: a tiny MQTT 3.1.1 broker over WebSocket.
 *                        The pages already seal everything with the table code
 *                        (AES-GCM), so the relay only ever sees scrambled bytes.
 *   /api/cloud/<s>/<d>   cloud saves: encrypted pieces stored per "space". The space id
 *                        and the key both come from the player's private cloud code in
 *                        the browser; the server never sees the code or the contents.
 *   /api/report          error reports: POST from the "Send report" button; filed as an issue in a
 *                        private GitHub repo. Off until REPORT_REPO (owner/name) and the secret
 *                        GH_REPORT_TOKEN are set on this Worker.
 *   /api/license         license keys for the sellable edition: POST {key} is checked with the store
 *                        (LICENSE_PROVIDER = gumroad or lemonsqueezy, LICENSE_PRODUCT = the Full product
 *                        id(s), LICENSE_PRODUCT_BASIC = the Basic product id(s), comma-separated).
 *                        Subscriptions: keys are checked again every LICENSE_RECHECK_DAYS (default 7).
 *                        Optional: LICENSE_STORE, LICENSE_BUY_URL, LICENSE_BUY_URL_BASIC,
 *                        LICENSE_PORTAL_URL, LICENSE_TRIAL_DAYS, LICENSE_PROMO. Off until LICENSE_PROVIDER is set.
 *   /api/league          the forge league: monthly scores from tables that opt in (GET top 50, POST a score)
 *   /api/link/<room>     linked tables: a small feed of posts sealed with the shared link code
 *   /api/bot/<id>        the Discord bot: the DM page publishes what the bot may show (PUT) and makes link codes
 *   /api/discord         Discord interactions endpoint (needs the secret DISCORD_PUBLIC_KEY; to register the
 *                        /forge command also DISCORD_APP_ID and the secret DISCORD_BOT_TOKEN)
 *   /GrandForge.html     optional DM password: set a secret DM_PASSWORD (and optionally
 *                        a variable DM_USER, default "dm") on this Worker in Cloudflare.
 */

const SEC_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Strict-Transport-Security': 'max-age=63072000; includeSubDomains',
  'Cross-Origin-Opener-Policy': 'same-origin'
};

function json(obj, status = 200, extra = {}) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...SEC_HEADERS, ...extra }
  });
}

/* ------------------------------------------------------------------ */
/* DM password                                                         */
/* ------------------------------------------------------------------ */
const enc = new TextEncoder();
function sameText(a, b) {
  const x = enc.encode(a), y = enc.encode(b);
  if (x.length !== y.length) { crypto.subtle.timingSafeEqual(x, x); return false; }
  return crypto.subtle.timingSafeEqual(x, y);
}
// The DM lock. A signed cookie from the login page (/login) lets the DM in for 30 days.
// The old browser password box (Basic auth) still works, for tools and old bookmarks.
const DM_COOKIE = 'ds_dm', DM_DAYS = 30;
async function dmSign(env, exp) {
  const key = await crypto.subtle.importKey('raw', enc.encode('drakensteel-dm:' + env.DM_PASSWORD), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = new Uint8Array(await crypto.subtle.sign('HMAC', key, enc.encode('dm:' + exp)));
  return btoa(String.fromCharCode(...sig)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function dmCookieOf(request) {
  const m = (request.headers.get('Cookie') || '').match(/(?:^|;\s*)ds_dm=([0-9]+)\.([A-Za-z0-9_-]+)/);
  return m ? { exp: +m[1], sig: m[2] } : null;
}
async function dmAllowed(request, env) {
  const pw = env.DM_PASSWORD;
  if (!pw) return true;
  const c = dmCookieOf(request);
  if (c && c.exp > Date.now() && sameText(c.sig, await dmSign(env, c.exp))) return true;
  const h = request.headers.get('Authorization') || '';
  if (!h.startsWith('Basic ')) return false;
  let dec = '';
  try { dec = atob(h.slice(6).trim()); } catch (e) { return false; }
  const i = dec.indexOf(':');
  if (i < 0) return false;
  const userOk = sameText(dec.slice(0, i), env.DM_USER || 'dm');
  const passOk = sameText(dec.slice(i + 1), pw);
  return userOk && passOk;
}
function safeNext(n) { return /^\/(forge|tv|play|demo)?(-[a-z]{2})?\/?(\?[\w=&%-]*)?$/.test(n || '') ? n : '/forge'; }
function loginPage(next, bad) {
  const esc = t => String(t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  return '<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"><meta name="robots" content="noindex"><title>Sign in · DRAKENSTEEL</title><style>'
    + '*{box-sizing:border-box}body{margin:0;min-height:100vh;display:grid;place-items:center;background:radial-gradient(closest-side at 50% 0,rgba(225,29,72,.22),transparent 70%),#09090b;color:#f4f4f5;font:16px/1.5 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;padding:24px}'
    + '.card{width:100%;max-width:400px;background:#16161a;border:1px solid #26262c;border-radius:20px;padding:34px 30px;box-shadow:0 30px 90px -30px rgba(225,29,72,.45)}'
    + '.logo{display:block;text-align:center;font:600 24px Georgia,serif;letter-spacing:.22em;color:#fff;text-decoration:none;margin-bottom:6px}.logo b{color:#e11d48;font-weight:600}'
    + 'p{color:#a1a1aa;text-align:center;margin:0 0 24px;font-size:15px}label{display:block;font-size:13px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:#a1a1aa;margin:0 0 8px}'
    + 'input{width:100%;background:#000;border:1px solid #3f3f46;border-radius:12px;color:#fff;padding:13px 15px;font-size:16px}input:focus{outline:2px solid #fb7185;border-color:transparent}'
    + '.row{display:flex;align-items:center;gap:8px;margin:14px 0 20px;color:#d4d4d8;font-size:15px}.row input{width:auto;accent-color:#e11d48}'
    + 'button{width:100%;border:0;border-radius:12px;padding:14px;font:600 16px system-ui,sans-serif;color:#fff;background:linear-gradient(180deg,#f43f5e,#be123c);cursor:pointer;box-shadow:0 8px 30px -8px rgba(225,29,72,.7)}'
    + '.bad{background:rgba(225,29,72,.12);border:1px solid rgba(225,29,72,.45);color:#fda4af;border-radius:10px;padding:10px 12px;margin:0 0 16px;font-size:14px;text-align:center}'
    + '.foot{margin-top:22px;text-align:center;font-size:14px;color:#71717a}.foot a{color:#fda4af;text-decoration:none}'
    + '</style></head><body><main class="card"><a class="logo" href="/">DRAKEN<b>STEEL</b></a><p>Sign in to your DM forge</p>'
    + (bad ? '<div class="bad" role="alert">That password isn&#39;t right. Try again.</div>' : '')
    + '<form method="post" action="/login"><input type="hidden" name="next" value="' + esc(next) + '">'
    + '<input type="text" name="username" value="dm" autocomplete="username" hidden>'
    + '<label for="pw">Password</label><input id="pw" type="password" name="password" autocomplete="current-password" required autofocus>'
    + '<label class="row"><input type="checkbox" name="remember" checked> Keep me signed in for 30 days</label>'
    + '<button type="submit">Sign in</button></form>'
    + '<div class="foot">Just looking? <a href="/demo">Try the live demo</a> · <a href="/play">I&#39;m a player</a></div></main></body></html>';
}
async function handleLogin(request, env, url) {
  const html = (body, status, extra) => new Response(body, { status: status || 200, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', ...SEC_HEADERS, ...(extra || {}) } });
  if (url.pathname === '/logout') {
    return new Response(null, { status: 302, headers: { Location: '/', 'Set-Cookie': DM_COOKIE + '=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Lax', 'Cache-Control': 'no-store', ...SEC_HEADERS } });
  }
  if (!env.DM_PASSWORD) return new Response(null, { status: 302, headers: { Location: safeNext(url.searchParams.get('next')), ...SEC_HEADERS } });
  if (request.method === 'POST') {
    let f; try { f = await request.formData(); } catch (e) { return html(loginPage('/forge', true), 400); }
    const next = safeNext(String(f.get('next') || ''));
    if (!sameText(String(f.get('password') || ''), env.DM_PASSWORD)) {
      await new Promise(r => setTimeout(r, 800)); // slow down guessing
      return html(loginPage(next, true), 401);
    }
    const exp = Date.now() + DM_DAYS * 864e5, keep = !!f.get('remember');
    const cookie = DM_COOKIE + '=' + exp + '.' + (await dmSign(env, exp)) + '; Path=/; HttpOnly; Secure; SameSite=Lax' + (keep ? '; Max-Age=' + DM_DAYS * 86400 : '');
    return new Response(null, { status: 303, headers: { Location: next, 'Set-Cookie': cookie, 'Cache-Control': 'no-store', ...SEC_HEADERS } });
  }
  if (await dmAllowed(request, env)) return new Response(null, { status: 302, headers: { Location: safeNext(url.searchParams.get('next')), ...SEC_HEADERS } });
  return html(loginPage(safeNext(url.searchParams.get('next')), false));
}

/* ------------------------------------------------------------------ */
/* Router                                                              */
/* ------------------------------------------------------------------ */
const ROOM_RE = /^[0-9a-f]{32}$/;
const SPACE_RE = /^[0-9a-f]{64}$/;
const DOC_RE = /^[A-Za-z0-9._~:@+-]{1,160}$/;

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const p = url.pathname;

    if (p === '/api/health') {
      return json({ forge: 1, relay: 1, cloud: 1, dmLock: !!env.DM_PASSWORD, report: !!(env.REPORT_REPO && env.GH_REPORT_TOKEN), license: !!env.LICENSE_PROVIDER, league: 1, link: 1, bot: !!env.DISCORD_PUBLIC_KEY, botRegister: !!(env.DISCORD_APP_ID && env.DISCORD_BOT_TOKEN) });
    }

    let m = p.match(/^\/mqtt\/([^/]+)$/);
    if (m) {
      if (!ROOM_RE.test(m[1])) return json({ error: 'bad room' }, 400);
      if ((request.headers.get('Upgrade') || '').toLowerCase() !== 'websocket') return json({ error: 'websocket only' }, 426);
      return env.RELAY.get(env.RELAY.idFromName(m[1])).fetch(request);
    }

    m = p.match(/^\/api\/cloud\/([^/]+)\/([^/]+)$/);
    if (m) {
      if (!SPACE_RE.test(m[1]) || !DOC_RE.test(m[2])) return json({ error: 'bad name' }, 400);
      if (request.method !== 'GET' && request.method !== 'PUT') return json({ error: 'method' }, 405, { Allow: 'GET, PUT' });
      const stub = env.VAULT.get(env.VAULT.idFromName(m[1]));
      const r = await stub.fetch(request);
      if (request.method !== 'GET' || r.status !== 404) return r;
      // Moving house: a save not here yet is copied from the old worker the first time it is asked for.
      const o = await fromOld(env, url, p);
      if (!o || o.status !== 200) return r;
      const body = await o.arrayBuffer();
      try { await stub.fetch(new Request(request.url, { method: 'PUT', body, headers: { 'Content-Length': String(body.byteLength) } })); } catch (e) {}
      return new Response(body, { headers: { 'Content-Type': 'application/octet-stream', 'Cache-Control': 'no-store', ...SEC_HEADERS } });
    }

    // Page addresses: /forge (DM), /play (players), /tv (table display); -es etc. for other languages.
    // The old file names forward to them, keeping ?… and (in the browser) #….
    m = p.match(/^\/(GrandForge|Player)(?:\.([a-z]{2}))?(?:\.html)?\/?$/i);
    if (m && request.method === 'GET') {
      const sp = new URLSearchParams(url.search);
      let name = /^g/i.test(m[1]) ? 'forge' : 'play';
      if (name === 'play' && sp.has('tv')) { name = 'tv'; sp.delete('tv'); }
      const q = sp.toString().replace(/=(?=&|$)/g, '');
      return new Response(null, { status: 301, headers: { Location: '/' + name + (m[2] ? '-' + m[2].toLowerCase() : '') + (q ? '?' + q : ''), 'Cache-Control': 'public, max-age=3600', ...SEC_HEADERS } });
    }
    if (p === '/login' || p === '/logout') return handleLogin(request, env, url);
    if (/^\/demo\/?$/.test(p)) { // the public demo: the sellable edition, unlocked, in the sandbox
      const r = await env.ASSETS.fetch(new Request(new URL('/Demo' + url.search, url), request));
      const o = new Response(r.body, r); o.headers.set('Cache-Control', 'no-cache'); return o;
    }
    const pretty = p.match(/^\/(forge|play|tv)(?:-([a-z]{2}))?\/?$/);
    const pageFile = pretty ? (pretty[1] === 'forge' ? 'GrandForge' : 'Player') + (pretty[2] ? '.' + pretty[2] : '') : '';
    const dmJs = /^\/dm\/[a-f0-9]{16}\.js$/.test(p);
    const assetReq = () => pageFile ? new Request(new URL('/' + pageFile + url.search, url), request) : request;
    if (pageFile && pretty[1] !== 'forge') {
      const r = await env.ASSETS.fetch(assetReq());
      if (r.status === 404) return env.ASSETS.fetch(request);
      const o = new Response(r.body, r); o.headers.set('Cache-Control', 'no-cache'); return o;
    }
    if (dmJs || pageFile) {
      if (!(await dmAllowed(request, env))) {
        if (pageFile) return new Response(null, { status: 302, headers: { Location: '/login?next=' + encodeURIComponent(p + url.search), 'Cache-Control': 'no-store', ...SEC_HEADERS } });
        return new Response('The DM page needs you to sign in at /login.\n', { status: 401, headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store', ...SEC_HEADERS } });
      }
      const res = await env.ASSETS.fetch(assetReq());
      const out = new Response(res.body, res);
      out.headers.set('Cache-Control', env.DM_PASSWORD ? 'private, no-cache' : 'no-cache');
      if (dmJs) out.headers.set('Cache-Control', (env.DM_PASSWORD ? 'private' : 'public') + ', max-age=31536000, immutable');
      return out;
    }

/*@EB{*/    // Google Search Console ownership check for this site (served as-is, no .html redirect).
    if (p === '/google5438a2f6a18b5e85.html') {
      return new Response('google-site-verification: google5438a2f6a18b5e85.html', { headers: { 'Content-Type': 'text/html; charset=utf-8', ...SEC_HEADERS } });
    }

/*}@EB*/    if (p === '/api/league') return handleLeague(request, env, url);
    m = p.match(/^\/api\/link\/([0-9a-f]{32})$/);
    if (m) return handleLink(request, env, m[1], url);
    m = p.match(/^\/api\/bot\/([0-9a-f]{32})(?:\/(code))?$/);
    if (m) return handleBot(request, env, m[1], m[2]);
    if (p === '/api/discord') return handleDiscord(request, env);
    if (p === '/api/discord/register') return handleDiscordRegister(request, env);
    if (p === '/api/report') return handleReport(request, env, url);
    if (p === '/api/license') return handleLicense(request, env, url);

    if (p.startsWith('/api/')) return json({ error: 'not found' }, 404);
    if (/^\/p\/[a-f0-9]{16}\.js$/.test(p)) { const r = await env.ASSETS.fetch(request); const o = new Response(r.body, r); o.headers.set('Cache-Control', 'public, max-age=31536000, immutable'); return o; }
    return env.ASSETS.fetch(request);
  }
};

/* ------------------------------------------------------------------ */
/* Error reports -> GitHub issues                                      */
/* Only what the page sends: the error text, the page, the version and */
/* the browser. Never the campaign. Throttled per visitor and deduped. */
/* ------------------------------------------------------------------ */
const REP = { seen: new Map(), ip: new Map() };
function sameSite(request, url) { const o = request.headers.get('Origin'); return !o || o === url.origin; }
async function handleReport(request, env, url) {
  if (request.method === 'GET') return json({ on: !!(env.REPORT_REPO && env.GH_REPORT_TOKEN) });
  if (request.method !== 'POST') return json({ error: 'method' }, 405, { Allow: 'GET, POST' });
  if (!env.REPORT_REPO || !env.GH_REPORT_TOKEN) return json({ ok: false, off: true });
  if (!sameSite(request, url)) return json({ error: 'origin' }, 403);
  let b; try { b = await request.json(); } catch (e) { return json({ error: 'bad body' }, 400); }
  const clip = (v, n) => String(v == null ? '' : v).replace(/[\u0000-\u001f]+/g, ' ').slice(0, n);
  const msg = clip(b.m, 600), page = clip(b.page, 40), ver = clip(b.v, 24), ua = clip(b.ua, 160), ed = clip(b.ed, 10), note = clip(b.note, 400);
  if (!msg) return json({ error: 'empty' }, 400);
  const now = Date.now(), ip = request.headers.get('CF-Connecting-IP') || 'x';
  const ipl = (REP.ip.get(ip) || []).filter(t => now - t < 3600e3); if (ipl.length >= 5) return json({ ok: false, limited: true }, 429);
  const key = page + '|' + msg.slice(0, 160); const last = REP.seen.get(key); if (last && now - last < 6 * 3600e3) return json({ ok: true, dup: true });
  ipl.push(now); REP.ip.set(ip, ipl); REP.seen.set(key, now); if (REP.seen.size > 500) REP.seen.clear();
  const body = '**Page:** ' + page + ' (' + (ed || 'full') + ' edition, build ' + ver + ')\n**Browser:** ' + ua + '\n\n```\n' + msg + '\n```\n' + (note ? '\n**What they were doing:** ' + note + '\n' : '') + '\n_Sent from the forge\'s "Send report" button._';
  const r = await fetch('https://api.github.com/repos/' + env.REPORT_REPO + '/issues', { method: 'POST', headers: { Authorization: 'Bearer ' + env.GH_REPORT_TOKEN, Accept: 'application/vnd.github+json', 'User-Agent': 'grand-forge-worker', 'Content-Type': 'application/json' }, body: JSON.stringify({ title: 'Forge error: ' + msg.slice(0, 80), body, labels: ['forge-error'] }) });
  return json({ ok: r.ok }, r.ok ? 200 : 502);
}

/* ------------------------------------------------------------------ */
/* License keys for the sellable edition                               */
/* ------------------------------------------------------------------ */
// Subscriptions: a key is checked again every LICENSE_RECHECK_DAYS (7), so a subscription that ends
// locks within a week. Products may list several ids (comma-separated), e.g. a monthly and a yearly one.
function licIds(v) { return String(v || '').split(',').map(x => x.trim()).filter(Boolean); }
function licInfo(env) {
  return {
    buy: env.LICENSE_BUY_URL || '', basicBuy: env.LICENSE_BUY_URL_BASIC || '', portal: env.LICENSE_PORTAL_URL || '',
    trial: Math.max(0, Math.min(60, parseInt(env.LICENSE_TRIAL_DAYS || '0', 10) || 0)),
    promo: String(env.LICENSE_PROMO || '').slice(0, 160),
  };
}
async function handleLicense(request, env, url) {
  const prov = (env.LICENSE_PROVIDER || '').toLowerCase();
  if (request.method === 'GET') return json(Object.assign({ on: !!prov }, prov ? licInfo(env) : {}));
  if (request.method !== 'POST') return json({ error: 'method' }, 405, { Allow: 'GET, POST' });
  if (!prov) return json({ ok: true, off: true });
  if (!sameSite(request, url)) return json({ error: 'origin' }, 403);
  let b; try { b = await request.json(); } catch (e) { return json({ error: 'bad body' }, 400); }
  const key = String(b.key || '').trim().slice(0, 100);
  const info = licInfo(env);
  if (!/^[A-Za-z0-9-]{8,100}$/.test(key)) return json(Object.assign({ ok: false, why: 'That does not look like a license key.' }, info));
  const days = Math.max(1, Math.min(30, parseInt(env.LICENSE_RECHECK_DAYS || '7', 10) || 7));
  const full = licIds(env.LICENSE_PRODUCT), basicIds = licIds(env.LICENSE_PRODUCT_BASIC);
  let ok = false, why = 'The store does not know this key.', tier = 'full', ended = false, plan = '';
  try {
    if (prov === 'gumroad') {
      const list = full.map(p => [p, 'full']).concat(basicIds.map(p => [p, 'basic']));
      if (!list.length) list.push(['', 'full']);
      for (const [prod, t] of list) {
        const f = new URLSearchParams({ product_id: prod, license_key: key, increment_uses_count: 'false' });
        const r = await fetch('https://api.gumroad.com/v2/licenses/verify', { method: 'POST', body: f });
        const d = await r.json(); const pu = d.purchase || {};
        if (!d.success) continue;
        tier = t;
        const past = v => v && Date.parse(v) <= Date.now();
        if (pu.refunded || pu.chargebacked || pu.disputed) why = 'This purchase was refunded or disputed.';
        else if (past(pu.subscription_ended_at) || past(pu.subscription_failed_at)) { ended = true; why = 'Your subscription has ended. Renew it to unlock the ' + (t === 'basic' ? 'Basic' : 'Full') + ' edition again; your forge is kept.'; }
        else ok = true;
        plan = String(pu.recurrence || '');
        break;
      }
    } else if (prov === 'lemonsqueezy') {
      const r = await fetch('https://api.lemonsqueezy.com/v1/licenses/validate', { method: 'POST', headers: { Accept: 'application/json' }, body: new URLSearchParams({ license_key: key }) });
      const d = await r.json(); const m = d.meta || {}, lk = d.license_key || {};
      const pid = String(m.product_id || ''), st = String(lk.status || '');
      const store = env.LICENSE_STORE ? String(m.store_id || '') === String(env.LICENSE_STORE) : true;
      const isBasic = basicIds.indexOf(pid) >= 0, isFull = full.indexOf(pid) >= 0 || (!full.length && !isBasic);
      tier = isBasic ? 'basic' : 'full';
      plan = String(m.variant_name || '').slice(0, 40);
      if (!pid && !d.valid) why = 'The store does not know this key.';
      else if (!store || !(isFull || isBasic)) why = 'This key is for a different product.';
      else if (st === 'expired') { ended = true; why = 'Your subscription has ended. Renew it to unlock the ' + (isBasic ? 'Basic' : 'Full') + ' edition again; your forge is kept.'; }
      else if (st === 'disabled') why = 'The store turned this key off (a refund or a cancelled order).';
      else ok = !!d.valid;
    } else why = 'Licensing is set to an unknown store.';
  } catch (e) { return json(Object.assign({ ok: false, retry: true, why: 'The store could not be reached. Try again in a minute.' }, info), 502); }
  if (ok) return json(Object.assign({ ok: true, tier, plan, exp: Date.now() + days * 864e5 }, info));
  return json(Object.assign({ ok: false, why, ended, tier }, info));
}

/* ------------------------------------------------------------------ */
/* Relay: a minimal MQTT 3.1.1 broker for one table (QoS 0, retained   */
/* messages, last will). One Durable Object per table room.            */
/* ------------------------------------------------------------------ */
const MAX_PACKET = 20000;      // the pages send at most ~16 kB per message
const MAX_RETAINED = 120;      // presence of up to ~100 people per table
const MAX_SOCKETS = 64;
const IDLE_CLEANUP_MS = 24 * 3600 * 1000;

function vlen(n) { const a = []; do { let b = n % 128; n = Math.floor(n / 128); if (n > 0) b |= 128; a.push(b); } while (n > 0); return a; }
function pkt(head, body) { const v = vlen(body.length), out = new Uint8Array(1 + v.length + body.length); out[0] = head; out.set(v, 1); out.set(body, 1 + v.length); return out; }
function str16(s) { const b = enc.encode(s), o = new Uint8Array(2 + b.length); o[0] = b.length >> 8; o[1] = b.length & 255; o.set(b, 2); return o; }
function concat(a, b) { const o = new Uint8Array(a.length + b.length); o.set(a); o.set(b, a.length); return o; }
function publishPacket(topic, payload, retain) { return pkt(0x30 | (retain ? 1 : 0), concat(str16(topic), payload)); }
function b64(u8) { let s = ''; for (const x of u8) s += String.fromCharCode(x); return btoa(s); }
function unb64(s) { const t = atob(s), o = new Uint8Array(t.length); for (let i = 0; i < t.length; i++) o[i] = t.charCodeAt(i); return o; }
function matches(filter, topic) {
  if (filter.endsWith('/#')) { const base = filter.slice(0, -2); return topic === base || topic.startsWith(base + '/'); }
  return filter === topic;
}

export class Relay {
  constructor(ctx) { this.ctx = ctx; this.rate = new Map(); }

  async fetch(request) {
    const room = new URL(request.url).pathname.split('/').pop();
    if (this.ctx.getWebSockets().length >= MAX_SOCKETS) return new Response('table full', { status: 503 });
    const [client, server] = Object.values(new WebSocketPair());
    this.ctx.acceptWebSocket(server);
    server.serializeAttachment({ room, ok: false, subs: [], will: null });
    await this.ctx.storage.deleteAlarm();
    const proto = (request.headers.get('Sec-WebSocket-Protocol') || '').split(',').map(s => s.trim());
    return new Response(null, { status: 101, webSocket: client, headers: proto.includes('mqtt') ? { 'Sec-WebSocket-Protocol': 'mqtt' } : {} });
  }

  prefix(att) { return 'dndforge/v1/' + att.room; }

  async deliver(topic, payload, from) {
    const live = publishPacket(topic, payload, false);
    for (const ws of this.ctx.getWebSockets()) {
      const a = ws.deserializeAttachment();
      if (!a || !a.ok || !a.subs.some(f => matches(f, topic))) continue;
      try { ws.send(live); } catch (e) { /* closed */ }
    }
  }

  async retain(topic, payload) {
    const key = 'r:' + topic;
    if (!payload.length) { await this.ctx.storage.delete(key); return; }
    const have = await this.ctx.storage.get(key);
    if (!have) {
      const all = await this.ctx.storage.list({ prefix: 'r:', limit: MAX_RETAINED + 1 });
      if (all.size >= MAX_RETAINED) return;
    }
    await this.ctx.storage.put(key, payload);
  }

  allowed(ws) {
    const now = Date.now(), r = this.rate.get(ws) || { t: now, n: 0 };
    if (now - r.t > 1000) { r.t = now; r.n = 0; }
    r.n++; this.rate.set(ws, r);
    return r.n <= 40;
  }

  async webSocketMessage(ws, msg) {
    if (typeof msg === 'string' || msg.byteLength > MAX_PACKET || !this.allowed(ws)) { ws.close(1008, 'bad message'); return; }
    const buf = new Uint8Array(msg);
    let i = 1, mul = 1, len = 0, b;
    do { if (i >= buf.length) return ws.close(1002, 'bad packet'); b = buf[i++]; len += (b & 127) * mul; mul *= 128; } while ((b & 128) && i < 5);
    if (buf.length < i + len) return ws.close(1002, 'bad packet');
    const type = buf[0] >> 4, fl = buf[0] & 15, body = buf.subarray(i, i + len);
    const a = ws.deserializeAttachment();
    const rd = (o) => { const n = (body[o] << 8) | body[o + 1]; return [new TextDecoder().decode(body.subarray(o + 2, o + 2 + n)), o + 2 + n]; };

    if (type === 1) { // CONNECT
      let o; [, o] = rd(0); // protocol name
      const flags = body[o + 1]; o += 4;
      [, o] = rd(o); // client id
      let will = null;
      if (flags & 0x04) {
        let wt; [wt, o] = rd(o);
        const wl = (body[o] << 8) | body[o + 1], wp = body.subarray(o + 2, o + 2 + wl);
        if (wt.startsWith(this.prefix(a) + '/') && wl <= 256) will = { t: wt, p: b64(wp), r: !!(flags & 0x20) };
      }
      ws.serializeAttachment({ ...a, ok: true, will });
      ws.send(new Uint8Array([0x20, 2, 0, 0]));
      return;
    }
    if (!a.ok) return ws.close(1002, 'connect first');

    if (type === 3) { // PUBLISH
      const [topic, o] = rd(0);
      const payload = body.slice(o + (((fl >> 1) & 3) ? 2 : 0));
      if (!topic.startsWith(this.prefix(a) + '/') || topic.includes('#') || topic.includes('+')) return;
      if (fl & 1) await this.retain(topic, payload);
      await this.deliver(topic, payload, ws);
      return;
    }
    if (type === 8) { // SUBSCRIBE
      const pid = [body[0], body[1]];
      let o = 2; const granted = [], subs = a.subs.slice();
      while (o < body.length) {
        let f; [f, o] = rd(o); o += 1;
        const ok = (f === this.prefix(a) || f.startsWith(this.prefix(a) + '/')) && !f.includes('+') && (!f.includes('#') || f.endsWith('/#')) && subs.length < 4;
        if (ok) subs.push(f);
        granted.push(ok ? 0 : 0x80);
      }
      ws.serializeAttachment({ ...a, subs });
      ws.send(pkt(0x90, new Uint8Array(pid.concat(granted))));
      const stored = await this.ctx.storage.list({ prefix: 'r:' });
      for (const [key, val] of stored) {
        const topic = key.slice(2);
        if (subs.some(f => matches(f, topic))) { try { ws.send(publishPacket(topic, new Uint8Array(val), true)); } catch (e) { /* closed */ } }
      }
      return;
    }
    if (type === 12) { ws.send(new Uint8Array([0xD0, 0])); return; } // PINGREQ
    if (type === 14) { ws.serializeAttachment({ ...a, will: null }); ws.close(1000, 'bye'); return; } // DISCONNECT
  }

  async gone(ws) {
    this.rate.delete(ws);
    const a = ws.deserializeAttachment();
    if (a && a.will) {
      const p = unb64(a.will.p);
      if (a.will.r) await this.retain(a.will.t, p);
      await this.deliver(a.will.t, p, ws);
      ws.serializeAttachment({ ...a, will: null });
    }
    if (this.ctx.getWebSockets().filter(w => w !== ws).length === 0) await this.ctx.storage.setAlarm(Date.now() + IDLE_CLEANUP_MS);
  }
  async webSocketClose(ws) { await this.gone(ws); }
  async webSocketError(ws) { await this.gone(ws); }
  async alarm() { if (this.ctx.getWebSockets().length === 0) await this.ctx.storage.deleteAll(); }
}

/* ------------------------------------------------------------------ */
/* Vault: encrypted cloud-save pieces for one space.                   */
/* ------------------------------------------------------------------ */
const MAX_DOC = 300 * 1024;
const MAX_DOCS = 4000;
const MAX_SPACE = 60 * 1024 * 1024;

export class Vault {
  constructor(ctx) { this.ctx = ctx; }

  async fetch(request) {
    const doc = decodeURIComponent(new URL(request.url).pathname.split('/').pop());
    const key = 'd:' + doc;
    if (request.method === 'GET') {
      const v = await this.ctx.storage.get(key);
      if (!v) return new Response('', { status: 404, headers: { 'Cache-Control': 'no-store', ...SEC_HEADERS } });
      return new Response(v, { headers: { 'Content-Type': 'application/octet-stream', 'Cache-Control': 'no-store', ...SEC_HEADERS } });
    }
    const len = +(request.headers.get('Content-Length') || 0);
    if (len > MAX_DOC) return json({ error: 'too big' }, 413);
    const body = new Uint8Array(await request.arrayBuffer());
    if (body.length > MAX_DOC || body.length < 29) return json({ error: 'bad size' }, 413);
    const meta = (await this.ctx.storage.get('meta')) || { n: 0, bytes: 0 };
    const old = await this.ctx.storage.get(key);
    const n = meta.n + (old ? 0 : 1), bytes = meta.bytes - (old ? old.byteLength : 0) + body.length;
    if (n > MAX_DOCS || bytes > MAX_SPACE) return json({ error: 'space full' }, 507);
    await this.ctx.storage.put({ [key]: body, meta: { n, bytes, at: Date.now() } });
    return json({ ok: 1 });
  }
}

/* ------------------------------------------------------------------ */
/* Board: the forge league, linked tables and the Discord bot          */
/* ------------------------------------------------------------------ */
const LINK_RE = /^[0-9a-f]{32}$/;
const SEASON_RE = /^\d{4}-(0[1-9]|1[0-2])$/;
async function sha(t) { const b = new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(t))); return Array.from(b).map(x => (x < 16 ? '0' : '') + x.toString(16)).join(''); }
function board(env, name, op, args) { return env.BOARD.get(env.BOARD.idFromName(name)).fetch(new Request('https://board/' + op, { method: 'POST', body: JSON.stringify(args || {}) })).then(r => r.json()); }
function cleanName(t, n) { return String(t || '').replace(/[\u0000-\u001f\u007f<>]/g, '').replace(/https?:\/\/\S+/gi, '').replace(/\s+/g, ' ').trim().slice(0, n || 32); }
function nInt(v, max) { v = Math.floor(+v || 0); return v < 0 ? 0 : v > max ? max : v; }

/* The old worker (env.OLD_ORIGIN, e.g. https://grandforge.<account>.workers.dev) still holds what was saved
   before the move. Reads that find nothing here ask it once; when it is gone, they just find nothing. */
async function fromOld(env, url, path) {
  const o = String(env.OLD_ORIGIN || '').replace(/\/+$/, '');
  if (!/^https:\/\//.test(o)) return null;
  try { if (new URL(o).host === url.host) return null; return await fetch(o + path, { headers: { 'X-Forge-Copy': '1' }, signal: AbortSignal.timeout(4000) }); } catch (e) { return null; }
}
async function oldJson(env, url, path) { const r = await fromOld(env, url, path); if (!r || !r.ok) return null; try { return await r.json(); } catch (e) { return null; } }

async function handleLeague(request, env, url) {
  if (request.method === 'GET') {
    const s = url.searchParams.get('s') || new Date().toISOString().slice(0, 7);
    if (!SEASON_RE.test(s)) return json({ error: 'bad season' }, 400);
    const top = await board(env, 'league:' + s, 'top', {});
    if (!top.n) { const o = await oldJson(env, url, '/api/league?s=' + s); if (o && o.n) return json(o); }
    return json(top);
  }
  if (request.method !== 'POST') return json({ error: 'method' }, 405);
  let b; try { b = await request.json(); } catch (e) { return json({ error: 'bad json' }, 400); }
  const s = new Date().toISOString().slice(0, 7);
  if (!LINK_RE.test(String(b.tid || '')) || String(b.tsec || '').length < 20) return json({ error: 'bad table' }, 400);
  const st = b.stats || {};
  const stats = { items: nInt(st.items, 9999), legend: nInt(st.legend, 999), master: nInt(st.master, 999), nat20: nInt(st.nat20, 9999), best: nInt(st.best, 6) };
  const name = cleanName(b.name) || 'A nameless forge';
  return json(await board(env, 'league:' + s, 'score', { tid: b.tid, th: await sha('league|' + b.tsec), name, stats }));
}

async function handleLink(request, env, room, url) {
  if (request.method === 'GET') {
    const since = +url.searchParams.get('since') || 0, here = await board(env, 'link:' + room, 'read', { since });
    const o = await oldJson(env, url, '/api/link/' + room + '?since=' + since);
    if (o && Array.isArray(o.posts) && o.posts.length) {
      const seen = new Set(here.posts.map(x => x.at + '|' + x.b));
      here.posts = here.posts.concat(o.posts.filter(x => x && typeof x.b === 'string' && !seen.has(x.at + '|' + x.b))).sort((x, y) => x.at - y.at).slice(-100);
    }
    return json(here);
  }
  if (request.method !== 'POST') return json({ error: 'method' }, 405);
  const t = await request.text();
  if (t.length > 16000 || !/^[A-Za-z0-9_-]+$/.test(t)) return json({ error: 'bad post' }, 400);
  return json(await board(env, 'link:' + room, 'post', { b: t }));
}

async function handleBot(request, env, lid, sub) {
  const h = request.headers.get('Authorization') || '';
  const key = h.startsWith('Bearer ') ? h.slice(7).trim() : '';
  if (key.length < 20 || (await sha('bot|' + key)).slice(0, 32) !== lid) return json({ error: 'bad key' }, 403);
  const kh = await sha('botkey|' + key);
  if (sub === 'code' && request.method === 'POST') return json(await board(env, 'bot', 'code', { lid, kh }));
  if (!sub && request.method === 'PUT') {
    const t = await request.text();
    if (t.length > 60000) return json({ error: 'too big' }, 413);
    try { JSON.parse(t); } catch (e) { return json({ error: 'bad json' }, 400); }
    return json(await board(env, 'bot', 'snap', { lid, kh, snap: t }));
  }
  return json({ error: 'method' }, 405);
}

/* Discord: the interactions endpoint (set it in the Discord developer portal) */
function hexBytes(h) { const o = new Uint8Array(h.length / 2); for (let i = 0; i < o.length; i++) o[i] = parseInt(h.substr(i * 2, 2), 16); return o; }
async function discordVerify(request, env, body) {
  const sig = request.headers.get('X-Signature-Ed25519') || '', ts = request.headers.get('X-Signature-Timestamp') || '';
  if (!/^[0-9a-f]{128}$/i.test(sig) || !ts || !/^[0-9a-f]{64}$/i.test(env.DISCORD_PUBLIC_KEY || '')) return false;
  try {
    const k = await crypto.subtle.importKey('raw', hexBytes(env.DISCORD_PUBLIC_KEY), { name: 'Ed25519' }, false, ['verify']);
    return await crypto.subtle.verify('Ed25519', k, hexBytes(sig), enc.encode(ts + body));
  } catch (e) { return false; }
}
const DISCORD_COMMANDS = [{
  name: 'forge', description: 'DRAKENSTEEL at your table', type: 1, options: [
    { type: 1, name: 'status', description: 'What is on the anvil right now' },
    { type: 1, name: 'party', description: 'The party\'s forged items' },
    { type: 1, name: 'item', description: 'One forged item in full', options: [{ type: 3, name: 'name', description: 'Part of the item\'s name', required: true }] },
    { type: 1, name: 'gazette', description: 'The latest news from the forge' },
    { type: 1, name: 'roll', description: 'Roll a d20', options: [{ type: 4, name: 'mod', description: 'Modifier' }, { type: 4, name: 'dc', description: 'Difficulty' }] },
    { type: 1, name: 'link', description: 'Link this channel to a forge (DM only)', options: [{ type: 3, name: 'code', description: 'The code from the DM page', required: true }] },
    { type: 1, name: 'unlink', description: 'Unlink this channel' }
  ]
}];
const RCOL = { Common: 0x9ca3af, Uncommon: 0x22c55e, Rare: 0x3b82f6, 'Very Rare': 0xa855f7, Legendary: 0xf59e0b, Artifact: 0xef4444 };
function dReply(content, embeds, eph) { return json({ type: 4, data: { content: content || '', embeds: embeds || [], flags: eph ? 64 : 0, allowed_mentions: { parse: [] } } }); }
async function handleDiscord(request, env) {
  if (request.method !== 'POST') return json({ error: 'method' }, 405);
  if (!env.DISCORD_PUBLIC_KEY) return json({ error: 'bot off' }, 404);
  const body = await request.text();
  if (!(await discordVerify(request, env, body))) return new Response('bad signature', { status: 401 });
  let i; try { i = JSON.parse(body); } catch (e) { return new Response('bad json', { status: 400 }); }
  if (i.type === 1) return json({ type: 1 });
  if (i.type !== 2 || !i.data || i.data.name !== 'forge') return dReply('Unknown command.', [], true);
  const sub = (i.data.options || [])[0] || {}, opt = {};
  (sub.options || []).forEach(o => { opt[o.name] = o.value; });
  const ch = String(i.channel_id || '');
  const perms = BigInt((i.member && i.member.permissions) || '0');
  const canManage = !i.guild_id || (perms & 0x20n) === 0x20n || (perms & 0x8n) === 0x8n;
  if (sub.name === 'roll') {
    const d = 1 + (crypto.getRandomValues(new Uint32Array(1))[0] % 20), mod = Math.max(-20, Math.min(30, +opt.mod || 0)), tot = d + mod;
    const dc = opt.dc != null ? Math.max(1, Math.min(40, +opt.dc)) : null;
    const word = d === 20 ? ' — **natural 20!**' : d === 1 ? ' — natural 1' : '';
    return dReply('🎲 d20' + (mod ? (mod > 0 ? ' + ' : ' − ') + Math.abs(mod) : '') + ' = **' + tot + '** (rolled ' + d + ')' + word + (dc ? (tot >= dc ? ' ✅ beats DC ' : ' ❌ misses DC ') + dc : ''));
  }
  if (sub.name === 'link') {
    if (!canManage) return dReply('Only someone who can manage this channel can link it.', [], true);
    const r = await board(env, 'bot', 'link', { code: String(opt.code || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12), ch });
    return dReply(r.ok ? '⚒ This channel is now linked to the forge. Try `/forge status`.' : 'That code is wrong or has expired. Make a new one on the DM page.', [], true);
  }
  if (sub.name === 'unlink') {
    if (!canManage) return dReply('Only someone who can manage this channel can unlink it.', [], true);
    await board(env, 'bot', 'unlink', { ch });
    return dReply('This channel is no longer linked to a forge.', [], true);
  }
  const r = await board(env, 'bot', 'get', { ch });
  if (!r.snap) return dReply('This channel isn\'t linked to a forge yet. The DM can link it from **🤖 Discord bot** on the DM page.', [], true);
  let S; try { S = JSON.parse(r.snap); } catch (e) { S = {}; }
  const ago = r.at ? ' · updated <t:' + Math.floor(r.at / 1000) + ':R>' : '';
  const title = cleanName(S.t, 60) || 'DRAKENSTEEL';
  if (sub.name === 'status') {
    const f = S.f;
    if (!f) return dReply('', [{ title: '⚒ ' + title, description: 'The anvil is quiet. No forging in progress.' + ago, color: 0x78716c }]);
    return dReply('', [{ title: '🔥 ' + cleanName(f.item, 80), description: [cleanName(f.forge, 30) + ' forge' + (f.who ? ' · forging for ' + cleanName(f.who, 40) : ''), 'Step ' + nInt(f.n, 99) + ' of ' + nInt(f.of, 99) + ': **' + cleanName(f.step, 40) + '**', 'Forge Mastery **' + nInt(f.fm, 999) + '** · Instability **' + nInt(f.inst, 999) + '**'].join('\n') + ago, color: 0xf97316 }]);
  }
  const items = Array.isArray(S.items) ? S.items : [];
  if (sub.name === 'party') {
    if (!items.length) return dReply('', [{ title: '🎒 ' + title, description: 'No forged items yet.' + ago }]);
    const lines = items.slice(0, 25).map(x => '**' + cleanName(x.n, 60) + '** — ' + cleanName(x.r, 16) + (x.o ? ' · ' + cleanName(x.o, 30) : ''));
    return dReply('', [{ title: '🎒 ' + title + ': the party\'s items', description: lines.join('\n').slice(0, 3900) + (items.length > 25 ? '\n…and ' + (items.length - 25) + ' more' : '') + ago, color: 0xd4a017 }]);
  }
  if (sub.name === 'item') {
    const q = String(opt.name || '').toLowerCase().slice(0, 60);
    const x = items.find(y => String(y.n || '').toLowerCase() === q) || items.find(y => String(y.n || '').toLowerCase().includes(q));
    if (!x) return dReply('No item matching “' + cleanName(opt.name, 40) + '”.', [], true);
    const pw = (Array.isArray(x.p) ? x.p : []).slice(0, 8).map(t => '• ' + cleanName(t, 200)).join('\n');
    return dReply('', [{ title: '⚔ ' + cleanName(x.n, 100), description: [cleanName(x.r, 16) + ' ' + cleanName(x.f, 30) + (x.o ? ' · ' + cleanName(x.o, 30) : ''), pw].filter(Boolean).join('\n\n').slice(0, 3900), color: RCOL[x.r] || 0x78716c }]);
  }
  if (sub.name === 'gazette') {
    const g = (Array.isArray(S.g) ? S.g : []).slice(0, 8).map(t => '• ' + cleanName(t, 200));
    return dReply('', [{ title: '📰 The Anvil Gazette', description: (g.join('\n') || 'No news yet.') + ago, color: 0x92400e }]);
  }
  return dReply('Unknown command.', [], true);
}
async function handleDiscordRegister(request, env) {
  if (request.method !== 'POST') return json({ error: 'method' }, 405);
  if (!(await dmAllowed(request, env))) return json({ error: 'dm only' }, 401);
  if (!env.DISCORD_APP_ID || !env.DISCORD_BOT_TOKEN) return json({ error: 'not set up' }, 400);
  const r = await fetch('https://discord.com/api/v10/applications/' + env.DISCORD_APP_ID + '/commands', { method: 'PUT', headers: { Authorization: 'Bot ' + env.DISCORD_BOT_TOKEN, 'Content-Type': 'application/json' }, body: JSON.stringify(DISCORD_COMMANDS) });
  return json({ ok: r.ok, status: r.status, invite: 'https://discord.com/oauth2/authorize?client_id=' + env.DISCORD_APP_ID + '&scope=applications.commands' });
}

const LEAGUE_KEEP = 500;
export class Board {
  constructor(ctx) { this.ctx = ctx; }
  async fetch(request) {
    const op = new URL(request.url).pathname.slice(1), a = await request.json(), st = this.ctx.storage, now = Date.now();
    if (op === 'top') {
      const L = (await st.get('league')) || {};
      const rows = Object.keys(L).map(k => L[k]).sort((x, y) => y.score - x.score);
      return json({ n: rows.length, top: rows.slice(0, 50).map(r => ({ name: r.name, score: r.score, stats: r.stats, at: r.at })) });
    }
    if (op === 'score') {
      const L = (await st.get('league')) || {}, o = L[a.tid];
      if (o && o.th !== a.th) return json({ error: 'not your table' }, 403);
      if (o && now - o.at < 60000) return json({ ok: 1, wait: 1, score: o.score });
      const s = a.stats, score = s.items + s.legend * 25 + s.master * 10 + s.nat20 * 2 + s.best * 5;
      L[a.tid] = { name: a.name, stats: s, score, th: a.th, at: now };
      const ks = Object.keys(L);
      if (ks.length > LEAGUE_KEEP) ks.sort((x, y) => L[x].score - L[y].score).slice(0, ks.length - LEAGUE_KEEP).forEach(k => delete L[k]);
      await st.put('league', L);
      const rank = Object.keys(L).map(k => L[k].score).filter(v => v > score).length + 1;
      return json({ ok: 1, score, rank, n: Object.keys(L).length });
    }
    if (op === 'post') {
      const P = (await st.get('posts')) || [], recent = P.filter(p => now - p.at < 60000).length;
      if (recent >= 30) return json({ error: 'slow down' }, 429);
      const at = Math.max(now, P.length ? P[P.length - 1].at + 1 : 0);
      P.push({ at, b: a.b });
      while (P.length > 200) P.shift();
      await st.put('posts', P);
      await st.setAlarm(now + 30 * 864e5);
      return json({ ok: 1, at });
    }
    if (op === 'read') {
      const P = (await st.get('posts')) || [];
      return json({ posts: P.filter(p => p.at > a.since).slice(-100), now });
    }
    if (op === 'snap' || op === 'code') {
      const k = await st.get('k:' + a.lid);
      if (k && k !== a.kh) return json({ error: 'bad key' }, 403);
      if (!k) await st.put('k:' + a.lid, a.kh);
      if (op === 'snap') { await st.put('s:' + a.lid, { snap: a.snap, at: now }); return json({ ok: 1 }); }
      const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', r = crypto.getRandomValues(new Uint8Array(8));
      const code = Array.from(r).map(x => A[x % A.length]).join('');
      await st.put('c:' + code, { lid: a.lid, exp: now + 15 * 60000 });
      return json({ ok: 1, code });
    }
    if (op === 'link') {
      const c = a.code && (await st.get('c:' + a.code));
      if (!c || c.exp < now) return json({ ok: 0 });
      await st.delete('c:' + a.code);
      await st.put('ch:' + a.ch, c.lid);
      return json({ ok: 1 });
    }
    if (op === 'unlink') { await st.delete('ch:' + a.ch); return json({ ok: 1 }); }
    if (op === 'get') {
      const lid = await st.get('ch:' + a.ch);
      if (!lid) return json({});
      const s = await st.get('s:' + lid);
      return json(s || {});
    }
    return json({ error: 'op' }, 400);
  }
  async alarm() { await this.ctx.storage.deleteAll(); }
}
