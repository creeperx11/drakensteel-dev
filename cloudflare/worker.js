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
// DM login lockout: 10 wrong passwords from one connection in 15 minutes blocks it for 15 minutes.
// Counts live in the Accounts storage so every Cloudflare server shares them. Without it, only the slow-down applies.
async function dmTries(env, request, op) {
  if (!env.ACCOUNTS) return { locked: false };
  const ip = request.headers.get('CF-Connecting-IP') || request.headers.get('X-Forwarded-For') || 'unknown';
  try {
    const A = env.ACCOUNTS.get(env.ACCOUNTS.idFromName('main'));
    const r = await A.fetch(new Request('https://acct/dmf-' + op, { method: 'POST', body: JSON.stringify({ ip }) }));
    return await r.json();
  } catch (e) { return { locked: false }; }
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
  if ((await dmTries(env, request, 'get')).locked) return false;
  const userOk = sameText(dec.slice(0, i), env.DM_USER || 'dm');
  const passOk = sameText(dec.slice(i + 1), pw);
  if (!(userOk && passOk)) { await dmTries(env, request, 'add'); return false; }
  return true;
}
function safeNext(n) { if (n === '/api/discord/register' || n === '/api/account/gifts') return n; return /^\/(forge|creator|tv|play|demo)?(-[a-z]{2})?\/?(\?[\w=&%-]*)?$/.test(n || '') ? n : '/forge'; }
function loginPage(next, bad) {
  const esc = t => String(t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  return '<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"><link rel="icon" href="/favicon.ico"><meta name="robots" content="noindex"><title>Sign in · DRAKENSTEEL</title><style>'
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
    + (bad === 'locked' ? '<div class="bad" role="alert">Too many wrong passwords. Wait 15 minutes, then try again.</div>' : bad ? '<div class="bad" role="alert">That password isn&#39;t right. Try again.</div>' : '')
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
    if ((await dmTries(env, request, 'get')).locked) return html(loginPage(next, 'locked'), 429, { 'Retry-After': '900' });
    if (!sameText(String(f.get('password') || '').trim(), String(env.DM_PASSWORD).trim())) {
      const t = await dmTries(env, request, 'add');
      await new Promise(r => setTimeout(r, 800)); // slow down guessing
      return html(loginPage(next, t.locked ? 'locked' : true), t.locked ? 429 : 401, t.locked ? { 'Retry-After': '900' } : {});
    }
    await dmTries(env, request, 'clear');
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
      return json({ forge: 1, relay: 1, cloud: 1, dmLock: !!env.DM_PASSWORD, report: !!(env.REPORT_REPO && env.GH_REPORT_TOKEN), license: !!env.LICENSE_PROVIDER, accounts: !!env.ACCOUNTS, gumroadMissing: gumOn(env) ? ['GUMROAD_PING_KEY', 'GUMROAD_ACCESS_TOKEN'].filter(k => !String(env[k] || '').trim()) : undefined, paddleMissing: ['PADDLE_CLIENT_TOKEN', 'PADDLE_PRICE_BASIC_MONTHLY', 'PADDLE_PRICE_BASIC_YEARLY', 'PADDLE_PRICE_FULL_MONTHLY', 'PADDLE_PRICE_FULL_YEARLY', 'PADDLE_WEBHOOK_SECRET', 'PADDLE_API_KEY'].filter(k => /PRICE/.test(k) ? !paddlePrice(env, /BASIC/.test(k) ? 'basic' : 'full', /YEARLY/.test(k) ? 'y' : 'm') : !String(env[k] || '').trim()), billing: gumOn(env) && env.GUMROAD_PING_KEY && env.GUMROAD_ACCESS_TOKEN ? 'gumroad' : paddleOn(env) && env.PADDLE_WEBHOOK_SECRET ? 'paddle' : lemonOn(env) && env.LEMON_WEBHOOK_SECRET ? 'lemon' : (env.STRIPE_SECRET_KEY && env.STRIPE_WEBHOOK_SECRET ? 'stripe' : ''), league: 1, link: 1, bot: !!env.DISCORD_PUBLIC_KEY, botRegister: !!(env.DISCORD_APP_ID && env.DISCORD_BOT_TOKEN) });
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
    if (/^\/(account|app)\/?$/.test(p)) { // the buyer's account page, and the buyer's forge (the sellable edition; its plan comes from the account)
      const r = await env.ASSETS.fetch(new Request(new URL(p.startsWith('/account') ? '/account' : '/Demo', url), request));
      const o = new Response(r.body, r); o.headers.set('Cache-Control', 'no-cache');
      if (p.startsWith('/account')) o.headers.set('Content-Security-Policy', "default-src 'self'; script-src 'self' 'unsafe-inline' https://cdn.paddle.com; style-src 'self' 'unsafe-inline' https://cdn.paddle.com; img-src 'self' data: https://*.paddle.com; frame-src https://buy.paddle.com https://sandbox-buy.paddle.com; connect-src 'self' https://*.paddle.com; font-src 'self' data: https://cdn.paddle.com; base-uri 'self'; form-action 'self'; frame-ancestors 'none'");
      return o;
    }
    if (/^\/demo\/?$/.test(p)) { // the public demo: the sellable edition, unlocked, in the sandbox
      const r = await env.ASSETS.fetch(new Request(new URL('/Demo' + url.search, url), request));
      const o = new Response(r.body, r); o.headers.set('Cache-Control', 'no-cache'); return o;
    }
    const pretty = p.match(/^\/(forge|creator|play|tv)(?:-([a-z]{2}))?\/?$/);
    const pageFile = pretty ? (pretty[1] === 'forge' || pretty[1] === 'creator' ? 'GrandForge' : 'Player') + (pretty[2] ? '.' + pretty[2] : '') : '';
    const dmJs = /^\/dm\/[a-f0-9]{16}\.js$/.test(p);
    const assetReq = () => pageFile ? new Request(new URL('/' + pageFile + url.search, url), request) : request;
    if (pageFile && pretty[1] !== 'forge' && pretty[1] !== 'creator') {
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
    if (p === '/.well-known/security.txt' || p === '/security.txt') { // how to report a security problem (RFC 9116)
      const exp = new Date(Date.now() + 180 * 864e5).toISOString().slice(0, 10) + 'T00:00:00.000Z';
      return new Response('Contact: https://github.com/creeperx11/drakensteel/issues\nExpires: ' + exp + '\nPreferred-Languages: en, es\nCanonical: https://drakensteel.com/.well-known/security.txt\nPolicy: https://drakensteel.com/terms\n', { headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'public, max-age=86400', ...SEC_HEADERS } });
    }
    if (p === '/google5438a2f6a18b5e85.html') {
      return new Response('google-site-verification: google5438a2f6a18b5e85.html', { headers: { 'Content-Type': 'text/html; charset=utf-8', ...SEC_HEADERS } });
    }

/*}@EB*/    if (p === '/api/league') return handleLeague(request, env, url);
    m = p.match(/^\/api\/link\/([0-9a-f]{32})$/);
    if (m) return handleLink(request, env, m[1], url);
    m = p.match(/^\/api\/bot\/([0-9a-f]{32})(?:\/(code))?$/);
    if (m) return handleBot(request, env, m[1], m[2]);
    if (p.startsWith('/api/discord')) ['DISCORD_PUBLIC_KEY', 'DISCORD_APP_ID', 'DISCORD_BOT_TOKEN'].forEach(k => { if (typeof env[k] === 'string') env[k] = env[k].trim(); });
    if (p === '/api/discord') return handleDiscord(request, env);
    if (p === '/api/discord/register') return handleDiscordRegister(request, env);
    if (p === '/api/report') return handleReport(request, env, url);
    if (p === '/api/license') return handleLicense(request, env, url);
    if (p.startsWith('/api/account/')) return handleAccount(request, env, url);
    if (p === '/api/stripe') return handleStripe(request, env);
    if (p === '/api/lemon') return handleLemon(request, env);
    if (p === '/api/paddle') return handlePaddle(request, env);
    if (p === '/api/gumroad') return handleGumroad(request, env, url);
    if (p === '/api/gumroad/setup') return gumSetup(request, env, url);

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
    const r = await board(env, 'bot', 'snap', { lid, kh, snap: t });
    let posted = 0;
    if (r && r.ok && env.DISCORD_BOT_TOKEN && Array.isArray(r.fresh) && r.fresh.length && Array.isArray(r.chs) && r.chs.length) {
      for (const ch of r.chs) for (const x of r.fresh) { if (await discordPostItem(env, ch, x, r.t)) posted++; }
    }
    return json({ ok: r && r.ok ? 1 : 0, posted, error: r && r.error });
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
const RAR_COLOR = { common: 0x9ca3af, uncommon: 0x22c55e, rare: 0x3b82f6, 'very rare': 0xa855f7, legendary: 0xf59e0b, artifact: 0xef4444, mythic: 0xec4899 };
// Post one newly finished item to a linked channel as the bot. Mentions are switched off.
async function discordPostItem(env, ch, x, forgeName) {
  if (!/^\d{5,25}$/.test(String(ch))) return false;
  const rar = cleanName(x.r, 16), pw = (Array.isArray(x.p) ? x.p : []).slice(0, 6).map(t => '\u2022 ' + cleanName(t, 200)).join('\n');
  const embed = {
    author: { name: '\u2692 ' + (cleanName(forgeName, 40) || 'DRAKENSTEEL') + ' \u00b7 a new item leaves the forge' },
    title: '\u2694 ' + cleanName(x.n, 100),
    description: [[rar, cleanName(x.f, 30)].filter(Boolean).join(' ') + (x.o ? ' \u00b7 forged for **' + cleanName(x.o, 40) + '**' : ''), pw].filter(Boolean).join('\n\n').slice(0, 3900),
    color: RAR_COLOR[String(x.r || '').toLowerCase()] || 0xc9a24a,
    footer: { text: 'Use /forge item to see it again' }
  };
  try {
    const r = await fetch('https://discord.com/api/v10/channels/' + ch + '/messages', { method: 'POST', headers: { Authorization: 'Bot ' + env.DISCORD_BOT_TOKEN, 'Content-Type': 'application/json' }, body: JSON.stringify({ embeds: [embed], allowed_mentions: { parse: [] } }) });
    return r.ok;
  } catch (e) { return false; }
}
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
  if (!(await dmAllowed(request, env))) {
    if (request.method === 'GET') return Response.redirect(new URL('/login?next=%2Fapi%2Fdiscord%2Fregister', request.url).toString(), 302);
    return json({ error: 'dm only' }, 401);
  }
  if (request.method === 'GET') {
    const st = k => env[k] ? '\u2705 set' : '\u274C missing';
    const ready = env.DISCORD_PUBLIC_KEY && env.DISCORD_APP_ID && env.DISCORD_BOT_TOKEN;
    let cmds = '';
    if (ready) {
      try {
        const cr = await fetch('https://discord.com/api/v10/applications/' + encodeURIComponent(env.DISCORD_APP_ID) + '/commands', { headers: { Authorization: 'Bot ' + env.DISCORD_BOT_TOKEN } });
        if (cr.ok) { const l = await cr.json(); cmds = Array.isArray(l) && l.length ? '\u2705 Discord has these commands: /' + l.map(c => c.name + ' (' + ((c.options || []).map(o => o.name).join(', ')) + ')').join(', /') : '\u274C Discord has no commands for this bot yet: press Register below.'; }
        else cmds = '\u274C Discord answered ' + cr.status + (cr.status === 401 ? ': the bot token is wrong.' : cr.status === 404 ? ': the Application ID is wrong.' : '');
      } catch (e) { cmds = 'Could not ask Discord.'; }
    }
    return new Response('<!doctype html><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1"><title>DRAKENSTEEL bot setup</title><body style="font:16px system-ui;background:#111;color:#eee;max-width:560px;margin:40px auto;padding:0 16px"><h2>DRAKENSTEEL Discord bot</h2><p>DISCORD_PUBLIC_KEY: ' + st('DISCORD_PUBLIC_KEY') + '<br>DISCORD_APP_ID: ' + st('DISCORD_APP_ID') + '<br>DISCORD_BOT_TOKEN: ' + st('DISCORD_BOT_TOKEN') + '</p>' + (cmds ? '<p>' + cmds.replace(/[<>&]/g, '') + '</p>' : '') + (ready ? '<form method=post action=/api/discord/register><button style="font-size:18px;padding:10px 18px">Register the /forge command</button></form>' : '<p>Add the three settings in Cloudflare first, then reload this page.</p>') + '</body>', { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } });
  }
  if (request.method !== 'POST') return json({ error: 'method' }, 405);
  if (!env.DISCORD_APP_ID || !env.DISCORD_BOT_TOKEN) return json({ error: 'not set up' }, 400);
  const r = await fetch('https://discord.com/api/v10/applications/' + env.DISCORD_APP_ID + '/commands', { method: 'PUT', headers: { Authorization: 'Bot ' + env.DISCORD_BOT_TOKEN, 'Content-Type': 'application/json' }, body: JSON.stringify(DISCORD_COMMANDS) });
  let detail = ''; if (!r.ok) { try { detail = (await r.text()).slice(0, 300); } catch (e) {} }
  const invite = 'https://discord.com/oauth2/authorize?client_id=' + encodeURIComponent(env.DISCORD_APP_ID) + '&scope=bot+applications.commands&permissions=19456';
  if (/form/.test(request.headers.get('Content-Type') || '')) {
    const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
    return new Response('<!doctype html><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1"><title>DRAKENSTEEL bot setup</title><body style="font:16px system-ui;background:#111;color:#eee;max-width:560px;margin:40px auto;padding:0 16px"><h2>DRAKENSTEEL Discord bot</h2>' + (r.ok ? '<p>\u2705 The /forge command is registered.</p><p><a style="color:#fbbf24;font-size:18px" href="' + esc(invite) + '">Add the bot to your server</a></p>' : '<p>\u274C Discord answered ' + r.status + '</p><pre style="white-space:pre-wrap">' + esc(detail) + '</pre><p>' + (r.status === 401 ? 'The bot token is wrong. Reset it in the Discord portal (Bot tab), put the new one in DISCORD_BOT_TOKEN in Cloudflare, and Deploy.' : r.status === 404 ? 'The Application ID is wrong. Copy it again from General Information into DISCORD_APP_ID.' : '') + '</p><p><a style="color:#fbbf24" href="/api/discord/register">Back</a></p>') + '</body>', { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } });
  }
  return json({ ok: r.ok, status: r.status, detail, invite: 'https://discord.com/oauth2/authorize?client_id=' + env.DISCORD_APP_ID + '&scope=bot+applications.commands&permissions=19456' });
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
      if (op === 'snap') {
        const old = await st.get('s:' + a.lid);
        await st.put('s:' + a.lid, { snap: a.snap, at: now });
        // New items since the last sync (never on the very first sync, so linking doesn't flood the channel)
        let fresh = [], chs = [];
        try {
          const N = JSON.parse(a.snap), O = old ? JSON.parse(old.snap) : null;
          const key = x => String(x.n || '') + '|' + String(x.f || '') + '|' + String(x.o || '');
          if (N && N.an !== 0 && O && Array.isArray(N.items) && Array.isArray(O.items)) {
            const had = new Set(O.items.map(key));
            fresh = N.items.filter(x => x && x.n && !had.has(key(x))).slice(0, 3);
          }
          if (fresh.length) {
            const L = await st.list({ prefix: 'ch:' });
            for (const [k, v] of L) if (v === a.lid && chs.length < 5) chs.push(k.slice(3));
          }
        } catch (e) { fresh = []; }
        return json({ ok: 1, fresh, chs, t: (() => { try { return JSON.parse(a.snap).t || ''; } catch (e) { return ''; } })() });
      }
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

/* ------------------------------------------------------------------ */
/* Accounts: email + password sign-in, the plan bought with Stripe, forge sync     */
/* ------------------------------------------------------------------ */
// Routes (all JSON, same-origin, session in an HttpOnly cookie "ds_acct"):
//   POST /api/account/signup {email,password}   POST /api/account/login {email,password}
//   POST /api/account/logout                    GET  /api/account/me
//   POST /api/account/forgot {email}            POST /api/account/reset {token,password}
//   POST /api/account/password {old,password}   POST /api/account/delete {password}
//   POST /api/account/checkout {tier,period}    -> {url} a Stripe Checkout page for this account
//   POST /api/account/portal                    -> {url} the Stripe billing portal (change plan, card, cancel)
//   PUT  /api/account/cloud {code}              the account's cloud-save code, so the forge follows you
//   POST /api/stripe                            Stripe webhook (secret STRIPE_WEBHOOK_SECRET)
// Settings: STRIPE_SECRET_KEY and STRIPE_WEBHOOK_SECRET (secrets), STRIPE_PRICE_FULL_MONTHLY,
//   STRIPE_PRICE_FULL_YEARLY, STRIPE_PRICE_BASIC_MONTHLY, STRIPE_PRICE_BASIC_YEARLY (price ids, price_...),
//   STRIPE_TRIAL_DAYS (optional), STRIPE_TAX ("on" for Stripe Tax on every checkout; off by default), RESEND_API_KEY (secret) and MAIL_FROM for the "forgot password"
//   email, OWNER_EMAILS (comma list, always Full). License keys (/api/license) keep working beside this.
const ACCT_COOKIE = 'ds_acct', ACCT_DAYS = 60, EMAIL_RE = /^[^\s@<>"]{1,64}@[^\s@<>"]{1,190}\.[a-z]{2,24}$/i;
const b64u = a => btoa(String.fromCharCode(...new Uint8Array(a))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const randTok = (n = 32) => b64u(crypto.getRandomValues(new Uint8Array(n)));
async function sha256(t) { return b64u(await crypto.subtle.digest('SHA-256', enc.encode(t))); }
async function pwHash(pw, salt) {
  const k = await crypto.subtle.importKey('raw', enc.encode(pw), 'PBKDF2', false, ['deriveBits']);
  return b64u(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode(salt), iterations: 100000 }, k, 256));
}
function acctTok(request) { const m = (request.headers.get('Cookie') || '').match(/(?:^|;\s*)ds_acct=([A-Za-z0-9_-]{20,80})/); return m ? m[1] : ''; }
function acctCookie(tok, days) { return ACCT_COOKIE + '=' + tok + '; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=' + Math.round(days * 86400); }
function sameOrigin(request, url) { const o = request.headers.get('Origin'); return !o || o === url.origin; }
const STRIPE_PRICES = { 'STRIPE_PRICE_FULL_MONTHLY': [2, 'm'], 'STRIPE_PRICE_FULL_YEARLY': [2, 'y'], 'STRIPE_PRICE_BASIC_MONTHLY': [1, 'm'], 'STRIPE_PRICE_BASIC_YEARLY': [1, 'y'] };
function priceOf(env, tier, period) { return String(env['STRIPE_PRICE_' + (tier === 'basic' ? 'BASIC' : 'FULL') + '_' + (period === 'y' ? 'YEARLY' : 'MONTHLY')] || '').trim(); }
function priceInfo(env, id) { for (const k in STRIPE_PRICES) if (id && env[k] === id) return STRIPE_PRICES[k]; return null; }
async function stripe(env, path, form, method) {
  const r = await fetch('https://api.stripe.com/v1/' + path, { method: method || (form ? 'POST' : 'GET'), headers: { Authorization: 'Bearer ' + env.STRIPE_SECRET_KEY, 'Content-Type': 'application/x-www-form-urlencoded' }, body: form ? new URLSearchParams(form).toString() : undefined });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error((j.error && j.error.message) || 'Stripe error ' + r.status);
  return j;
}
// What the account's plan unlocks right now (0 Free, 1 Basic, 2 Full)
function planNow(u, env) {
  if (licIds(env.OWNER_EMAILS).map(e => e.toLowerCase()).includes(u.email)) return { tier: 2, status: 'owner', active: true };
  const paid = planPaid(u), g = u.gift;
  if (g && (!g.until || g.until > Date.now()) && g.tier > (paid.active ? paid.tier : 0)) return { tier: g.tier, status: 'gift', active: true, ends: g.until ? new Date(g.until).toISOString() : '' };
  return paid;
}
function planPaid(u) {
  const p = u.plan;
  if (!p) return { tier: 0, status: 'none', active: false };
  const now = Date.now(), ends = p.ends ? Date.parse(p.ends) : 0;
  const active = ['active', 'trialing', 'on_trial', 'past_due'].includes(p.status) || (p.status === 'cancelled' && ends > now);
  return { tier: active ? p.tier : 0, status: p.status === 'trialing' ? 'on_trial' : p.status, active, renews: p.renews || '', ends: p.ends || '', trialEnds: p.trialEnds || '', portal: !!(p.customer || p.portal), updatePay: p.status === 'past_due' && !!(p.customer || p.updatePay), period: p.period || '' };
}
async function sendMail(env, to, subject, text) {
  if (!env.RESEND_API_KEY || !env.MAIL_FROM) return false;
  const r = await fetch('https://api.resend.com/emails', { method: 'POST', headers: { Authorization: 'Bearer ' + env.RESEND_API_KEY, 'Content-Type': 'application/json' }, body: JSON.stringify({ from: env.MAIL_FROM, to: [to], subject, text }) });
  return r.ok;
}
// Free plans for influencers and testers: only the owner can open this page (DM password or an owner email signed in).
// A gift is kept by email, so it works before the person has made an account.
async function handleGifts(request, env, call) {
  if (!(await dmAllowed(request, env))) {
    if (request.method === 'GET') return Response.redirect(new URL('/login?next=%2Fapi%2Faccount%2Fgifts', request.url).toString(), 302);
    return json({ error: 'owner only' }, 401);
  }
  const H = t => String(t == null ? '' : t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  let msg = '';
  if (request.method === 'POST') {
    const f = await request.formData().catch(() => null);
    const email = String((f && f.get('email')) || '').trim().toLowerCase();
    if (!EMAIL_RE.test(email)) msg = '\u274C That doesn\u2019t look like an email address.';
    else if (f.get('do') === 'revoke') { await call('gift-del', { email }); msg = '\u2705 Removed the free plan for ' + email + '.'; }
    else {
      const tier = f.get('tier') === 'basic' ? 1 : 2, days = Math.max(0, Math.min(3650, parseInt(f.get('days'), 10) || 0));
      const note = String(f.get('note') || '').replace(/[\u0000-\u001f]/g, ' ').slice(0, 80);
      await call('gift-set', { email, tier, until: days ? Date.now() + days * 864e5 : 0, note });
      msg = '\u2705 ' + email + ' now has ' + (tier === 2 ? 'Full DM' : 'Basic') + ' free' + (days ? ' for ' + days + ' days' : ' with no end date') + '. Tell them to sign in at drakensteel.com/account with that email.';
    }
  }
  const L = ((await call('gift-list', {})).list || []).sort((a, b) => b.at - a.at);
  const day = t => t ? new Date(t).toISOString().slice(0, 10) : 'never';
  const rows = L.map(g => '<tr><td>' + H(g.email) + '</td><td>' + (g.tier === 2 ? 'Full DM' : 'Basic') + '</td><td>' + (g.until && g.until < Date.now() ? 'ended ' + day(g.until) : day(g.until)) + '</td><td>' + (g.has ? '\u2705 yes' : 'not yet') + '</td><td>' + H(g.note) + '</td><td><form method="post"><input type="hidden" name="do" value="revoke"><input type="hidden" name="email" value="' + H(g.email) + '"><button>Remove</button></form></td></tr>').join('');
  const css = 'body{font:16px/1.5 system-ui,sans-serif;background:#1a1c1e;color:#f1efe9;max-width:980px;margin:0 auto;padding:24px}h1{font-family:Georgia,serif}h1 b{color:#d6b25e}label{display:block;margin:10px 0 4px;color:#a7a59e;font-size:13px;font-weight:700;text-transform:uppercase;letter-spacing:.05em}input,select{background:#121416;color:#f1efe9;border:2px solid #3a3f44;padding:10px;font-size:16px;width:100%;box-sizing:border-box}button{background:#059669;color:#fff;border:2px solid #c9a24a;padding:10px 16px;font-weight:700;cursor:pointer}td form button{background:#3a3f44;border-color:#555;padding:4px 10px}table{width:100%;border-collapse:collapse;margin-top:16px}td,th{border-bottom:1px solid #3a3f44;padding:8px;text-align:left;font-size:14px}.box{background:#26292c;border:2px solid #3a3f44;padding:20px;margin-top:16px}.msg{background:#0f3b2e;border:1px solid #10b981;padding:10px;margin-top:12px}.grid{display:grid;grid-template-columns:2fr 1fr 1fr;gap:12px}@media(max-width:700px){.grid{grid-template-columns:1fr}}';
  return new Response('<!doctype html><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1"><title>Free plans \u00b7 DRAKENSTEEL</title><style>' + css + '</style><h1>DRAKEN<b>STEEL</b> \u00b7 free plans</h1><p>Give someone a plan without paying: influencers, testers, friends. It switches on when they sign in at drakensteel.com/account with this email, even if they make the account later. Only you can open this page.</p>' + (msg ? '<div class="msg">' + H(msg) + '</div>' : '') +
    '<form class="box" method="post"><div class="grid"><div><label>Email</label><input name="email" type="email" required placeholder="creator@example.com"></div><div><label>Plan</label><select name="tier"><option value="full">Full DM</option><option value="basic">Basic</option></select></div><div><label>How long</label><select name="days"><option value="30">1 month</option><option value="90" selected>3 months</option><option value="180">6 months</option><option value="365">1 year</option><option value="0">No end date</option><option value="7">7 days (testing)</option></select></div></div><label>Note (only you see it)</label><input name="note" maxlength="80" placeholder="TikTok @name, tester, \u2026"><p><button>Give the free plan</button></p></form>' +
    '<div class="box"><b>' + L.length + ' free plan' + (L.length === 1 ? '' : 's') + '</b><table><tr><th>Email</th><th>Plan</th><th>Ends</th><th>Account made</th><th>Note</th><th></th></tr>' + (rows || '<tr><td colspan=6>None yet.</td></tr>') + '</table></div><p><a style="color:#6ee7b7" href="/account">Your account</a></p>',
    { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } });
}
async function handleAccount(request, env, url) {
  if (!env.ACCOUNTS) return json({ error: 'Accounts are not set up on this server yet.' }, 503);
  const A = env.ACCOUNTS.get(env.ACCOUNTS.idFromName('main'));
  const call = async (op, body) => { const r = await A.fetch(new Request('https://acct/' + op, { method: 'POST', body: JSON.stringify(body || {}) })); return r.json(); };
  const op = url.pathname.slice('/api/account/'.length);
  const tok = acctTok(request);
  if (request.method !== 'GET' && !sameOrigin(request, url)) return json({ error: 'Wrong origin.' }, 403);
  if (op === 'gifts') return handleGifts(request, env, call);
  let b = {};
  if (request.method === 'POST' || request.method === 'PUT') { try { b = await request.json(); } catch (e) { b = {}; } }
  const email = String(b.email || '').trim().toLowerCase(), pw = String(b.password || '');
  const pwBad = p => p.length < 8 ? 'Use at least 8 characters for your password.' : p.length > 200 ? 'That password is too long.' : '';
  const withGift = async u => { if (u && u.email) { const g = await call('gift-get', { email: u.email }); u.gift = g.g || null; } return u; };
  const me = async (u, setTok) => {
    await withGift(u);
    const out = { ok: 1, email: u.email, since: u.at, plan: planNow(u, env), cloud: u.cloud || '', info: licInfo(env), checkout: checkoutReady(env) };
    return json(out, 200, setTok ? { 'Set-Cookie': acctCookie(setTok, ACCT_DAYS) } : {});
  };
  if (op === 'signup' && request.method === 'POST') {
    if (!EMAIL_RE.test(email)) return json({ error: 'That doesn\u2019t look like an email address.' }, 400);
    const bad = pwBad(pw); if (bad) return json({ error: bad }, 400);
    const salt = randTok(16), hash = await pwHash(pw, salt), stok = randTok();
    const r = await call('signup', { email, salt, hash, sess: await sha256(stok) });
    if (r.error) return json(r, 409);
    return me(r.user, stok);
  }
  if (op === 'login' && request.method === 'POST') {
    const r = await call('salt', { email });
    if (r.locked) return json({ error: 'Too many tries. Wait 15 minutes, or reset your password.' }, 429);
    const hash = await pwHash(pw, r.salt || 'none:' + email);
    const stok = randTok();
    const v = await call('login', { email, hash, sess: await sha256(stok) });
    if (v.error) { await new Promise(x => setTimeout(x, 600)); return json({ error: 'That email and password don\u2019t match.' }, 401); }
    return me(v.user, stok);
  }
  if (op === 'logout') {
    if (tok) await call('logout', { sess: await sha256(tok) });
    return json({ ok: 1 }, 200, { 'Set-Cookie': acctCookie('', 0) });
  }
  if (op === 'forgot' && request.method === 'POST') {
    if (!env.RESEND_API_KEY || !env.MAIL_FROM) return json({ error: 'Password reset emails are not set up yet. Contact support.' }, 503);
    if (EMAIL_RE.test(email)) {
      const rt = randTok();
      const r = await call('forgot', { email, rt: await sha256(rt) });
      if (r.ok) await sendMail(env, email, 'Reset your DRAKENSTEEL password', 'Someone (hopefully you) asked to reset the password for this DRAKENSTEEL account.\n\nChoose a new password here (the link works for one hour):\n' + url.origin + '/account#reset=' + rt + '\n\nIf it wasn\u2019t you, ignore this email: your password stays the same.');
    }
    return json({ ok: 1 }); // the same answer either way, so nobody can test which emails have accounts
  }
  if (op === 'reset' && request.method === 'POST') {
    const bad = pwBad(pw); if (bad) return json({ error: bad }, 400);
    const salt = randTok(16), stok = randTok();
    const r = await call('reset', { rt: await sha256(String(b.token || '')), salt, hash: await pwHash(pw, salt), sess: await sha256(stok) });
    if (r.error) return json({ error: 'That reset link has expired. Ask for a new one.' }, 400);
    return me(r.user, stok);
  }
  if (op === 'webhook-test') return json({ error: 'no' }, 404);
  // everything below needs a signed-in account
  const s = tok ? await call('who', { sess: await sha256(tok) }) : {};
  if (!s.user) return json({ error: 'Not signed in.', signedOut: 1 }, 401, tok ? { 'Set-Cookie': acctCookie('', 0) } : {});
  const u = await withGift(s.user);
  if (op === 'me') return me(u);
  if (op === 'verify' && request.method === 'POST') { // re-check the signed-in account's password (DM tools in the forge)
    const r = await call('salt', { email: u.email });
    if (r.locked) return json({ error: 'Too many tries. Wait 15 minutes.' }, 429);
    const v = await call('check', { email: u.email, hash: await pwHash(pw, r.salt || 'none:' + u.email) });
    if (v.error) { await new Promise(x => setTimeout(x, 600)); return json({ error: 'That is not your account password.' }, 401); }
    return json({ ok: 1 });
  }
  if (op === 'password' && request.method === 'POST') {
    const bad = pwBad(pw); if (bad) return json({ error: bad }, 400);
    if (await pwHash(String(b.old || ''), u.salt) !== u.hash) return json({ error: 'Your current password isn\u2019t right.' }, 401);
    const salt = randTok(16), stok = randTok();
    const r = await call('setpw', { email: u.email, salt, hash: await pwHash(pw, salt), sess: await sha256(stok) });
    return me(r.user, stok);
  }
  if (op === 'delete' && request.method === 'POST') {
    if (await pwHash(pw, u.salt) !== u.hash) return json({ error: 'Your password isn\u2019t right.' }, 401);
    await call('delete', { email: u.email });
    return json({ ok: 1, note: planNow(u, env).active ? 'Your subscription is still running: cancel it with the link in your receipt email, or contact support.' : '' }, 200, { 'Set-Cookie': acctCookie('', 0) });
  }
  if (op === 'cloud' && request.method === 'PUT') {
    const code = String(b.code || '');
    if (code && !/^FORGE(-[A-Z0-9]{4}){5}$/.test(code)) return json({ error: 'bad code' }, 400);
    await call('cloud', { email: u.email, code });
    return json({ ok: 1 });
  }
  if (op === 'checkout' && request.method === 'POST') {
    if (gumOn(env)) { // Gumroad: send the buyer to the product page; the sale notice links the plan to this account
      const tier = b.tier === 'basic' ? 'basic' : 'full', period = b.period === 'y' ? 'y' : 'm', base = gumLink(env, tier);
      if (!base) return json({ error: 'The store isn\u2019t open yet. Check back soon!' }, 503);
      const pn = planNow(u, env);
      if (pn.active && u.plan && u.plan.provider === 'gumroad' && pn.status !== 'cancelled') {
        if (u.plan.tier === (tier === 'basic' ? 1 : 2) && u.plan.period === period) return json({ error: 'You\u2019re already on that plan.' }, 400);
        const oneProduct = gumLink(env, 'basic') === gumLink(env, 'full');
        return json({ error: oneProduct ? 'To switch plans, open Manage billing and change your tier or billing period there. Gumroad charges or credits the difference.' : 'To switch plans, cancel your current one with Manage billing first, then choose the new plan here. You keep what you paid for until it ends.' }, 409);
      }
      const q = new URLSearchParams({ wanted: 'true', email: u.email, account: u.id, recurrence: period === 'y' ? 'yearly' : 'monthly' });
      return json({ url: base + (base.includes('?') ? '&' : '?') + q.toString() });
    }
    if (paddleOn(env)) { // Paddle: the account page opens Paddle's checkout over the page; plan changes for payers go straight to Paddle
      const tier = b.tier === 'basic' ? 'basic' : 'full', period = b.period === 'y' ? 'y' : 'm', price = paddlePrice(env, tier, period);
      if (!price) return json({ error: 'The store isn\u2019t open yet. Check back soon!' }, 503);
      const pn = planNow(u, env);
      if (pn.active && u.plan && u.plan.provider === 'paddle' && u.plan.sub && pn.status !== 'cancelled') {
        if (u.plan.price === price) return json({ error: 'You\u2019re already on that plan.' }, 400);
        if (!env.PADDLE_API_KEY) return json({ error: 'To change plan, contact support for now.' }, 503);
        try {
          await paddleApi(env, 'subscriptions/' + encodeURIComponent(u.plan.sub), 'PATCH', { items: [{ price_id: price, quantity: 1 }], proration_billing_mode: 'prorated_immediately' });
          return json({ changed: 1 });
        } catch (e) { return json({ error: 'The plan change didn\u2019t go through: ' + e.message }, 502); }
      }
      return json({ paddle: { token: String(env.PADDLE_CLIENT_TOKEN).trim(), env: env.PADDLE_ENV === 'sandbox' ? 'sandbox' : 'production', price, email: u.email, account: u.id, success: url.origin + '/account?paid=1' } });
    }
    if (lemonOn(env)) { // Lemon Squeezy: its checkout link, with the email filled in and the account id passed back to us in the webhook
      const tier = b.tier === 'basic' ? 'basic' : 'full', period = b.period === 'y' ? 'y' : 'm', link = lemonLink(env, tier, period);
      if (!link) return json({ error: 'The store isn\u2019t open yet. Check back soon!' }, 503);
      const pn = planNow(u, env);
      if (pn.active && u.plan && u.plan.provider === 'lemon') { const pu = await lemonPortal(env, u.plan); if (pu) return json({ url: pu }); }
      const q = new URL(link);
      q.searchParams.set('checkout[email]', u.email);
      q.searchParams.set('checkout[custom][account]', u.id);
      q.searchParams.set('checkout[success_url]', url.origin + '/account?paid=1');
      return json({ url: q.toString() });
    }
    const tier = b.tier === 'basic' ? 'basic' : 'full', period = b.period === 'y' ? 'y' : 'm', price = priceOf(env, tier, period);
    if (!env.STRIPE_SECRET_KEY || !price) return json({ error: 'The store isn\u2019t open yet. Check back soon!' }, 503);
    const p = planNow(u, env);
    if (p.active && u.plan && u.plan.customer) { // already paying: changing plan happens in the billing portal
      const ps = await stripe(env, 'billing_portal/sessions', { customer: u.plan.customer, return_url: url.origin + '/account' });
      return json({ url: ps.url });
    }
    const f = { mode: 'subscription', 'line_items[0][price]': price, 'line_items[0][quantity]': '1', client_reference_id: u.id,
      success_url: url.origin + '/account?paid=1', cancel_url: url.origin + '/account', allow_promotion_codes: 'true',
      'subscription_data[metadata][account]': u.id, 'metadata[account]': u.id };
    if (u.plan && u.plan.customer) { f.customer = u.plan.customer; f['customer_update[address]'] = 'auto'; f['customer_update[name]'] = 'auto'; } else f.customer_email = u.email;
    if (env.STRIPE_TAX === 'on') { // Stripe Tax: works out and collects sales tax / VAT from the buyer's address (turn Stripe Tax on in the dashboard first)
      f['automatic_tax[enabled]'] = 'true'; f.billing_address_collection = 'required'; f['tax_id_collection[enabled]'] = 'true';
    }
    const trial = Math.max(0, Math.min(60, parseInt(env.STRIPE_TRIAL_DAYS || '0', 10) || 0));
    if (trial && !(u.plan && u.plan.customer)) f['subscription_data[trial_period_days]'] = String(trial);
    try { const cs = await stripe(env, 'checkout/sessions', f); return json({ url: cs.url }); }
    catch (e) { return json({ error: 'The checkout couldn\u2019t open: ' + e.message }, 502); }
  }
  if (op === 'portal' && request.method === 'POST') {
    if (u.plan && u.plan.provider === 'gumroad') return u.plan.sub ? json({ url: 'https://app.gumroad.com/subscriptions/' + encodeURIComponent(u.plan.sub) + '/manage' }) : json({ error: 'Use the link in your Gumroad receipt email to manage your plan.' }, 400);
    if (u.plan && u.plan.provider === 'paddle') {
      if (!env.PADDLE_API_KEY || !u.plan.customer) return json({ error: 'The billing page isn\u2019t available right now. Use the link in your Paddle receipt email.' }, 503);
      try { const r = await paddleApi(env, 'customers/' + encodeURIComponent(u.plan.customer) + '/portal-sessions', 'POST', u.plan.sub ? { subscription_ids: [u.plan.sub] } : {}); const g = r.data && r.data.urls && r.data.urls.general; if (g && g.overview) return json({ url: g.overview }); }
      catch (e) { return json({ error: 'The billing page couldn\u2019t open: ' + e.message }, 502); }
      return json({ error: 'The billing page couldn\u2019t open.' }, 502);
    }
    if (u.plan && u.plan.provider === 'lemon') { const pu = await lemonPortal(env, u.plan); return pu ? json({ url: pu }) : json({ error: 'The billing page isn\u2019t available right now. Use the link in your Lemon Squeezy receipt email.' }, 502); }
    if (!env.STRIPE_SECRET_KEY || !(u.plan && u.plan.customer)) return json({ error: 'No billing yet: pick a plan first.' }, 400);
    try { const ps = await stripe(env, 'billing_portal/sessions', { customer: u.plan.customer, return_url: url.origin + '/account' }); return json({ url: ps.url }); }
    catch (e) { return json({ error: 'The billing page couldn\u2019t open: ' + e.message }, 502); }
  }
  return json({ error: 'unknown' }, 404);
}
function checkoutReady(env) { if (gumOn(env)) { const b = !!gumLink(env, 'basic'), f = !!gumLink(env, 'full'); return { fullM: f, fullY: f, basicM: b, basicY: b, provider: 'gumroad' }; }
  if (paddleOn(env)) return { fullM: !!paddlePrice(env, 'full', 'm'), fullY: !!paddlePrice(env, 'full', 'y'), basicM: !!paddlePrice(env, 'basic', 'm'), basicY: !!paddlePrice(env, 'basic', 'y'), provider: 'paddle' };
  if (lemonOn(env)) return { fullM: !!lemonLink(env, 'full', 'm'), fullY: !!lemonLink(env, 'full', 'y'), basicM: !!lemonLink(env, 'basic', 'm'), basicY: !!lemonLink(env, 'basic', 'y'), provider: 'lemon' };
  const k = !!env.STRIPE_SECRET_KEY; return { fullM: k && !!priceOf(env, 'full', 'm'), fullY: k && !!priceOf(env, 'full', 'y'), basicM: k && !!priceOf(env, 'basic', 'm'), basicY: k && !!priceOf(env, 'basic', 'y') }; }
// Stripe tells us about every subscription change here (signed with STRIPE_WEBHOOK_SECRET).
async function stripeSigOk(raw, header, secret) {
  const parts = {}; String(header || '').split(',').forEach(x => { const i = x.indexOf('='); if (i > 0) (parts[x.slice(0, i)] = parts[x.slice(0, i)] || []).push(x.slice(i + 1)); });
  const t = (parts.t || [])[0]; if (!t || Math.abs(Date.now() / 1000 - +t) > 600) return false;
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const want = [...new Uint8Array(await crypto.subtle.sign('HMAC', key, enc.encode(t + '.' + raw)))].map(x => x.toString(16).padStart(2, '0')).join('');
  return (parts.v1 || []).some(v => sameText(v, want));
}
async function handleStripe(request, env) {
  if (request.method !== 'POST') return json({ error: 'method' }, 405);
  if (!env.STRIPE_WEBHOOK_SECRET || !env.ACCOUNTS) return json({ error: 'not set up' }, 503);
  const raw = await request.text();
  if (!(await stripeSigOk(raw, request.headers.get('Stripe-Signature'), env.STRIPE_WEBHOOK_SECRET))) return json({ error: 'bad signature' }, 400);
  let e; try { e = JSON.parse(raw); } catch (x) { return json({ error: 'bad json' }, 400); }
  const type = e.type || '', o = (e.data && e.data.object) || {};
  const A = env.ACCOUNTS.get(env.ACCOUNTS.idFromName('main'));
  const send = async body => (await A.fetch(new Request('https://acct/plan', { method: 'POST', body: JSON.stringify(body) }))).json();
  const iso = t => t ? new Date(t * 1000).toISOString() : '';
  if (type === 'checkout.session.completed') { // link the Stripe customer to the account straight away
    return json(await send({ id: String(o.client_reference_id || (o.metadata && o.metadata.account) || ''), email: String((o.customer_details && o.customer_details.email) || o.customer_email || '').toLowerCase(), patch: { customer: String(o.customer || ''), sub: String(o.subscription || '') } }));
  }
  if (!/^customer\.subscription\./.test(type)) return json({ ok: 1, ignored: type });
  const item = o.items && o.items.data && o.items.data[0], price = item && item.price && item.price.id, pi = priceInfo(env, price);
  const interval = item && item.price && item.price.recurring && item.price.recurring.interval;
  const plan = {
    sub: String(o.id || ''), customer: String(o.customer || ''), status: type === 'customer.subscription.deleted' ? 'expired' : String(o.status || ''),
    tier: pi ? pi[0] : 2, period: pi ? pi[1] : (interval === 'year' ? 'y' : 'm'), price: String(price || ''),
    renews: o.cancel_at_period_end ? '' : iso(o.current_period_end || (item && item.current_period_end)), ends: o.cancel_at_period_end ? iso(o.cancel_at || o.current_period_end || (item && item.current_period_end)) : '',
    trialEnds: iso(o.trial_end), at: Date.now(), evAt: +e.created || 0
  };
  if (o.cancel_at_period_end && plan.status === 'active') plan.status = 'cancelled';
  return json(await send({ id: String((o.metadata && o.metadata.account) || ''), customer: plan.customer, plan }));
}
// ---- Gumroad (merchant of record: it handles sales tax and VAT) ----
// GUMROAD_PRODUCT_URL_BASIC / GUMROAD_PRODUCT_URL_FULL (text: the membership product links, https://NAME.gumroad.com/l/...),
// or one GUMROAD_PRODUCT_URL whose tiers are named "Basic" and "Full DM"; GUMROAD_PING_KEY (secret: any long random text, part
// of the notice address); GUMROAD_ACCESS_TOKEN (secret: from a Gumroad application, used to check every sale with Gumroad and
// to register the notices). Open /api/gumroad/setup?key=GUMROAD_PING_KEY once to register them. Wins over Paddle, Lemon, Stripe.
const GUM_RE = /^https:\/\/([a-z0-9-]+\.)?gumroad\.com\/l\/[A-Za-z0-9_-]+\/?$/;
function gumLink(env, tier) { const v = String(env['GUMROAD_PRODUCT_URL_' + (tier === 'basic' ? 'BASIC' : 'FULL')] || env.GUMROAD_PRODUCT_URL || '').trim(); return GUM_RE.test(v) ? v.replace(/\/$/, '') : ''; }
function gumOn(env) { return !!(gumLink(env, 'basic') || gumLink(env, 'full')); }
const GUM_EVENTS = ['sale', 'refund', 'cancellation', 'subscription_updated', 'subscription_ended', 'subscription_restarted'];
function gumTier(env, productId, permalink, variantText) {
  const ids = licIds(env.GUMROAD_PRODUCTS_BASIC);
  if (productId && ids.includes(String(productId)) || permalink && ids.includes(String(permalink))) return 1;
  const bl = gumLink(env, 'basic'), fl = gumLink(env, 'full');
  if (bl && fl && bl !== fl && permalink) { if (bl.endsWith('/l/' + permalink)) return 1; if (fl.endsWith('/l/' + permalink)) return 2; }
  return /basic/i.test(String(variantText || '')) ? 1 : 2;
}
async function gumApi(env, path, method, form) {
  const u = 'https://api.gumroad.com/v2/' + path, body = new URLSearchParams(Object.assign({ access_token: String(env.GUMROAD_ACCESS_TOKEN).trim() }, form || {}));
  let last;
  for (let i = 0; i < 3; i++) {
    try {
      const r = await fetch(method === 'GET' || !method ? u + '?' + body : u, method && method !== 'GET' ? { method, body } : {});
      const j = await r.json().catch(() => ({}));
      if (r.ok && j.success !== false) return j;
      last = new Error(j.message || 'Gumroad error ' + r.status); if (r.status < 500) throw last;
    } catch (e) { last = e; if (!/Gumroad error 5|fetch|network/i.test(e.message || '') && e.name !== 'TypeError') throw e; }
    await new Promise(x => setTimeout(x, 300 * (i + 1) * (i + 1)));
  }
  throw last;
}
function gumAdd(iso, period) { const d = new Date(iso && Date.parse(iso) ? iso : Date.now()); if (period === 'y') d.setUTCFullYear(d.getUTCFullYear() + 1); else d.setUTCMonth(d.getUTCMonth() + 1); return d.toISOString(); }
async function handleGumroad(request, env, url) {
  if (request.method !== 'POST') return json({ error: 'method' }, 405);
  const key = String(env.GUMROAD_PING_KEY || '').trim();
  if (!key || !env.GUMROAD_ACCESS_TOKEN || !env.ACCOUNTS) return json({ error: 'not set up' }, 503);
  if (!sameText(url.searchParams.get('key') || '', key)) return json({ error: 'bad key' }, 401);
  let f = {};
  const ct = request.headers.get('Content-Type') || '';
  try { if (/json/i.test(ct)) f = await request.json(); else { const fd = await request.formData(); for (const [k, v] of fd) f[k] = String(v); } } catch (e) { return json({ error: 'bad body' }, 400); }
  if (env.GUMROAD_SELLER_ID && f.seller_id && String(f.seller_id) !== String(env.GUMROAD_SELLER_ID).trim()) return json({ error: 'wrong seller' }, 403);
  const ev = String(url.searchParams.get('ev') || f.resource_name || 'sale');
  const A = env.ACCOUNTS.get(env.ACCOUNTS.idFromName('main'));
  const put = async body => (await A.fetch(new Request('https://acct/plan', { method: 'POST', body: JSON.stringify(body) }))).json();
  const subId = String(f.subscription_id || '');
  if (ev === 'sale') {
    if (!f.sale_id) return json({ ok: 1, ignored: 'no sale id' });
    let s; // never trust the notice itself: ask Gumroad about this sale
    try { const j = await gumApi(env, 'sales/' + encodeURIComponent(f.sale_id)); s = j.sale; } catch (e) { return json({ error: 'could not check the sale: ' + e.message }, 502); }
    if (!s) return json({ error: 'unknown sale' }, 404);
    const sub = String(s.subscription_id || subId || '');
    if (!sub) return json({ ok: 1, ignored: 'not a membership' });
    const variantText = typeof s.variants === 'object' && s.variants ? Object.values(s.variants).join(' ') : String(s.variants_and_quantity || s.variants || f['variants[Tier]'] || '');
    const period = /year|annual/i.test(String(s.recurrence || f.recurrence || '')) ? 'y' : 'm', tier = gumTier(env, s.product_id || f.product_id, s.product_permalink || f.product_permalink, variantText);
    const when = s.created_at || f.sale_timestamp || new Date().toISOString();
    const refunded = s.refunded === true || String(s.refunded) === 'true' || s.chargebacked === true;
    const plan = { provider: 'gumroad', sub, customer: 'gs:' + sub, status: refunded ? 'expired' : 'active', tier, period, price: 'gumroad:' + tier + period, renews: refunded ? '' : gumAdd(when, period), ends: refunded ? new Date().toISOString() : '', trialEnds: '', at: Date.now(), evAt: Date.parse(when) / 1000 || Date.now() / 1000 };
    const account = String(f['url_params[account]'] || (f.url_params && f.url_params.account) || '');
    return json(await put({ id: account, customer: plan.customer, email: String(s.email || s.purchaser_email || f.email || '').toLowerCase(), plan }));
  }
  if (!subId) return json({ ok: 1, ignored: ev });
  const now = Date.now() / 1000;
  let patch = null;
  if (ev === 'cancellation') patch = { status: 'cancelled' };
  else if (ev === 'subscription_ended') patch = { status: 'expired', ends: new Date().toISOString(), renews: '' };
  else if (ev === 'subscription_restarted') patch = { status: 'active', ends: '' };
  else if (ev === 'refund') patch = String(f.refunded) === 'true' || f.refunded === true ? { status: 'expired', ends: new Date().toISOString(), renews: '' } : null;
  else if (ev === 'subscription_updated') {
    const tn = f['new_plan[tier][name]'] || (f.new_plan && f.new_plan.tier && f.new_plan.tier.name) || '', rc = f['new_plan[recurrence]'] || (f.new_plan && f.new_plan.recurrence) || '';
    patch = {}; if (tn) patch.tier = /basic/i.test(tn) ? 1 : 2; if (rc) patch.period = /year|annual/i.test(rc) ? 'y' : 'm';
    if (!Object.keys(patch).length) patch = null; else patch.price = 'gumroad:' + (patch.tier || '') + (patch.period || '');
  }
  if (!patch) return json({ ok: 1, ignored: ev });
  patch.evAt = now;
  return json(await put({ customer: 'gs:' + subId, patch }));
}
async function gumSetup(request, env, url) {
  const key = String(env.GUMROAD_PING_KEY || '').trim();
  if (!key || !env.GUMROAD_ACCESS_TOKEN) return json({ error: 'Set GUMROAD_PING_KEY and GUMROAD_ACCESS_TOKEN first.' }, 503);
  let given = url.searchParams.get('key');
  if (request.method === 'POST') { try { given = String((await request.formData()).get('key') || ''); } catch (e) { given = ''; } }
  if (given == null) return new Response('<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Connect Gumroad</title><body style="font-family:system-ui;background:#111;color:#eee;max-width:460px;margin:60px auto;padding:0 16px"><h2>Connect Gumroad</h2><p>Paste your GUMROAD_PING_KEY (the one saved in Cloudflare) and press Connect.</p><form method="post"><input name="key" type="password" autocomplete="off" style="width:100%;padding:10px;font-size:16px" autofocus><p><button style="padding:10px 18px;font-size:16px">Connect</button></p></form></body>', { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } });
  given = String(given).trim();
  if (!sameText(given, key)) return json({ error: 'bad key', hint: given ? 'The key does not match GUMROAD_PING_KEY in Cloudflare (it has ' + key.length + ' characters, you sent ' + given.length + ').' : 'No key was sent.' }, 401);
  const out = {};
  for (const ev of GUM_EVENTS) {
    const post = url.origin + '/api/gumroad?key=' + encodeURIComponent(key) + '&ev=' + ev;
    try {
      const have = await gumApi(env, 'resource_subscriptions', 'GET', { resource_name: ev });
      if ((have.resource_subscriptions || []).some(x => x.post_url === post)) { out[ev] = 'already on'; continue; }
      await gumApi(env, 'resource_subscriptions', 'PUT', { resource_name: ev, post_url: post });
      out[ev] = 'on';
    } catch (e) { out[ev] = 'failed: ' + e.message; }
  }
  return json({ ok: 1, notices: out });
}
// ---- Paddle (merchant of record: it handles sales tax and VAT) ----
// PADDLE_CLIENT_TOKEN (text, the public client-side token), PADDLE_ENV ("sandbox" while testing), PADDLE_API_KEY (secret),
// PADDLE_WEBHOOK_SECRET (secret, the notification destination's secret key), PADDLE_PRICE_BASIC_MONTHLY / _YEARLY,
// PADDLE_PRICE_FULL_MONTHLY / _YEARLY (price ids, pri_...). Paddle is used whenever the client token and a price are set.
function paddlePrice(env, tier, period) { const v = String(env['PADDLE_PRICE_' + (tier === 'basic' ? 'BASIC' : 'FULL') + '_' + (period === 'y' ? 'YEARLY' : 'MONTHLY')] || ''); return /^pri_[a-z0-9]+$/i.test(v) ? v : ''; }
function paddleOn(env) { return !!(String(env.PADDLE_CLIENT_TOKEN || '').trim() && (paddlePrice(env, 'full', 'm') || paddlePrice(env, 'full', 'y') || paddlePrice(env, 'basic', 'm') || paddlePrice(env, 'basic', 'y'))); }
function paddleInfo(env, id) { for (const t of ['basic', 'full']) for (const per of ['m', 'y']) if (id && paddlePrice(env, t, per) === id) return [t === 'basic' ? 1 : 2, per]; return null; }
async function paddleApi(env, path, method, body) {
  const base = env.PADDLE_ENV === 'sandbox' ? 'https://sandbox-api.paddle.com/' : 'https://api.paddle.com/';
  let last;
  for (let i = 0; i < 3; i++) { // retry only connection errors and 5xx, with backoff
    try {
      const r = await fetch(base + path, { method: method || 'GET', headers: { Authorization: 'Bearer ' + env.PADDLE_API_KEY, 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
      const j = await r.json().catch(() => ({}));
      if (r.ok) return j;
      last = new Error((j.error && (j.error.detail || j.error.code)) || 'Paddle error ' + r.status);
      if (r.status < 500) throw last;
    } catch (e) { last = e; if (e.message && !/fetch|network|Paddle error 5/i.test(e.message) && i === 0 && last === e && e.name !== 'TypeError') throw e; }
    await new Promise(x => setTimeout(x, 300 * (i + 1) * (i + 1)));
  }
  throw last;
}
async function paddleSigOk(raw, header, secret) {
  const parts = {}; String(header || '').split(';').forEach(x => { const i = x.indexOf('='); if (i > 0) (parts[x.slice(0, i).trim()] = parts[x.slice(0, i).trim()] || []).push(x.slice(i + 1).trim()); });
  const ts = (parts.ts || [])[0]; if (!ts || Math.abs(Date.now() / 1000 - +ts) > 300) return false;
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const want = [...new Uint8Array(await crypto.subtle.sign('HMAC', key, enc.encode(ts + ':' + raw)))].map(x => x.toString(16).padStart(2, '0')).join('');
  return (parts.h1 || []).some(v => sameText(v, want));
}
async function handlePaddle(request, env) {
  if (request.method !== 'POST') return json({ error: 'method' }, 405);
  if (!env.PADDLE_WEBHOOK_SECRET || !env.ACCOUNTS) return json({ error: 'not set up' }, 503);
  const raw = await request.text();
  if (!(await paddleSigOk(raw, request.headers.get('Paddle-Signature'), String(env.PADDLE_WEBHOOK_SECRET).trim()))) return json({ error: 'bad signature' }, 401);
  let e; try { e = JSON.parse(raw); } catch (x) { return json({ error: 'bad json' }, 400); }
  const type = String(e.event_type || ''), d = e.data || {};
  if (!/^subscription\./.test(type)) return json({ ok: 1, ignored: type });
  const item = (d.items || [])[0] || {}, price = (item.price && item.price.id) || item.price_id || '', pi = paddleInfo(env, price);
  const interval = item.price && item.price.billing_cycle && item.price.billing_cycle.interval;
  const sc = d.scheduled_change || null, cancelling = sc && sc.action === 'cancel';
  let status = String(d.status || '');
  if (status === 'canceled') status = 'expired'; else if (status === 'trialing') status = 'on_trial'; else if (cancelling && status === 'active') status = 'cancelled';
  const plan = {
    provider: 'paddle', sub: String(d.id || ''), customer: String(d.customer_id || ''), status, tier: pi ? pi[0] : 2, period: pi ? pi[1] : (interval === 'year' ? 'y' : 'm'), price: String(price),
    renews: cancelling ? '' : (d.next_billed_at || ''), ends: cancelling ? (sc.effective_at || '') : (status === 'expired' ? (d.canceled_at || '') : ''),
    trialEnds: status === 'on_trial' ? ((d.current_billing_period && d.current_billing_period.ends_at) || '') : '',
    updatePay: (d.management_urls && d.management_urls.update_payment_method) || '', at: Date.now(), evAt: Date.parse(d.updated_at || e.occurred_at || '') / 1000 || 0
  };
  const custom = d.custom_data || {};
  let email = '';
  if (!custom.account && plan.customer && env.PADDLE_API_KEY) { try { const c = await paddleApi(env, 'customers/' + encodeURIComponent(plan.customer)); email = String((c.data && c.data.email) || '').toLowerCase(); } catch (x) {} }
  const A = env.ACCOUNTS.get(env.ACCOUNTS.idFromName('main'));
  const r = await A.fetch(new Request('https://acct/plan', { method: 'POST', body: JSON.stringify({ id: String(custom.account || ''), customer: plan.customer, email, plan }) }));
  return json(await r.json());
}
// ---- Lemon Squeezy (merchant of record: it handles sales tax and VAT) ----
// LEMON_CHECKOUT_FULL_MONTHLY / _YEARLY, LEMON_CHECKOUT_BASIC_MONTHLY / _YEARLY: the variants' checkout links
// (Lemon Squeezy → Products → the product → Share), LEMON_WEBHOOK_SECRET (secret, the webhook signing secret),
// LEMON_API_KEY (secret, optional: fresh "Manage billing" links), LEMON_VARIANT_BASIC (comma list of Basic variant ids;
// otherwise a variant or product named "Basic" is Basic and the rest Full).
function lemonLink(env, tier, period) { const v = env['LEMON_CHECKOUT_' + (tier === 'basic' ? 'BASIC' : 'FULL') + '_' + (period === 'y' ? 'YEARLY' : 'MONTHLY')] || ''; return /^https:\/\/[a-z0-9-]+\.lemonsqueezy\.com\//i.test(v) ? v : ''; }
function lemonOn(env) { return !!(lemonLink(env, 'full', 'm') || lemonLink(env, 'full', 'y') || lemonLink(env, 'basic', 'm') || lemonLink(env, 'basic', 'y')); }
async function lemonPortal(env, plan) {
  if (env.LEMON_API_KEY && plan.sub) {
    try { const r = await fetch('https://api.lemonsqueezy.com/v1/subscriptions/' + encodeURIComponent(plan.sub), { headers: { Authorization: 'Bearer ' + env.LEMON_API_KEY, Accept: 'application/vnd.api+json' } });
      if (r.ok) { const j = await r.json(); const u = j.data && j.data.attributes && j.data.attributes.urls; if (u && u.customer_portal) return u.customer_portal; } } catch (e) {}
  }
  return plan.portal || '';
}
async function handleLemon(request, env) {
  if (request.method !== 'POST') return json({ error: 'method' }, 405);
  if (!env.LEMON_WEBHOOK_SECRET || !env.ACCOUNTS) return json({ error: 'not set up' }, 503);
  const raw = await request.text();
  const key = await crypto.subtle.importKey('raw', enc.encode(env.LEMON_WEBHOOK_SECRET), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const want = [...new Uint8Array(await crypto.subtle.sign('HMAC', key, enc.encode(raw)))].map(x => x.toString(16).padStart(2, '0')).join('');
  if (!sameText(String(request.headers.get('X-Signature') || ''), want)) return json({ error: 'bad signature' }, 401);
  let e; try { e = JSON.parse(raw); } catch (x) { return json({ error: 'bad json' }, 400); }
  const ev = (e.meta && e.meta.event_name) || '', d = (e.data && e.data.attributes) || {};
  if (!/^subscription_/.test(ev) || e.data.type !== 'subscriptions') return json({ ok: 1, ignored: ev });
  const custom = (e.meta && e.meta.custom_data) || {};
  const basicIds = licIds(env.LEMON_VARIANT_BASIC), vid = String(d.variant_id || '');
  const tier = basicIds.length ? (basicIds.includes(vid) ? 1 : 2) : planTierLemon(env, d);
  const plan = {
    provider: 'lemon', sub: String(e.data.id || ''), status: String(d.status || ''), tier,
    period: /year|annual/i.test((d.variant_name || '') + ' ' + (d.product_name || '')) ? 'y' : 'm', price: vid, product: String(d.product_id || ''),
    renews: d.cancelled ? '' : (d.renews_at || ''), ends: d.ends_at || '', trialEnds: d.trial_ends_at || '',
    portal: (d.urls && d.urls.customer_portal) || '', updatePay: (d.urls && d.urls.update_payment_method) || '', at: Date.now(), evAt: Date.parse(d.updated_at || '') / 1000 || 0
  };
  const A = env.ACCOUNTS.get(env.ACCOUNTS.idFromName('main'));
  const r = await A.fetch(new Request('https://acct/plan', { method: 'POST', body: JSON.stringify({ id: String(custom.account || ''), email: String(d.user_email || '').toLowerCase(), plan }) }));
  return json(await r.json());
}
function planTierLemon(env, d) {
  const id = String(d.product_id || '');
  if (licIds(env.LICENSE_PRODUCT_BASIC).includes(id)) return 1;
  if (licIds(env.LICENSE_PRODUCT).includes(id)) return 2;
  return /basic/i.test((d.product_name || '') + ' ' + (d.variant_name || '')) ? 1 : 2;
}
export class Accounts {
  constructor(ctx) { this.ctx = ctx; this.st = ctx.storage; }
  async fetch(request) {
    const op = new URL(request.url).pathname.slice(1), a = await request.json(), st = this.st, now = Date.now();
    const user = e => st.get('u:' + e);
    const pub = u => u && ({ id: u.id, email: u.email, at: u.at, plan: u.plan || null, cloud: u.cloud || '', salt: u.salt, hash: u.hash });
    const newSess = async (sess, email) => { await st.put('s:' + sess, { email, exp: now + ACCT_DAYS * 864e5 }); };
    const ok = o => new Response(JSON.stringify(o));
    if (op.startsWith('dmf-')) { // DM login lockout counts, one per connection
      const k = 'dmf:' + String(a.ip || '').slice(0, 80), f = (await st.get(k)) || { n: 0, t: 0 }, fresh = now - f.t > 15 * 6e4;
      if (op === 'dmf-get') return ok({ locked: !fresh && f.n >= 10 });
      if (op === 'dmf-clear') { await st.delete(k); return ok({ locked: false }); }
      const n = fresh ? 1 : f.n + 1; await st.put(k, { n, t: now }); return ok({ locked: n >= 10 });
    }
    if (op === 'gift-get') { const g = await st.get('g:' + a.email); return ok({ g: g ? { tier: g.tier, until: g.until || 0 } : null }); }
    if (op === 'gift-set') { await st.put('g:' + a.email, { tier: a.tier === 1 ? 1 : 2, until: +a.until || 0, note: a.note || '', at: now }); return ok({ ok: 1 }); }
    if (op === 'gift-del') { await st.delete('g:' + a.email); return ok({ ok: 1 }); }
    if (op === 'gift-list') {
      const L = await st.list({ prefix: 'g:' }), out = [];
      for (const [k, g] of L) { const e = k.slice(2); out.push({ email: e, tier: g.tier, until: g.until || 0, note: g.note || '', at: g.at || 0, has: !!(await st.get('u:' + e)) }); }
      return ok({ list: out });
    }
    if (op === 'signup') {
      if (await user(a.email)) return ok({ error: 'There\u2019s already an account for that email. Sign in instead.' });
      const u = { id: randTok(12), email: a.email, salt: a.salt, hash: a.hash, at: now, plan: null, cloud: '' };
      const early = await st.get('p:' + a.email); // bought before making the account
      if (early) { u.plan = early; await st.delete('p:' + a.email); }
      await st.put({ ['u:' + a.email]: u, ['i:' + u.id]: a.email }); await newSess(a.sess, a.email);
      return ok({ user: pub(u) });
    }
    if (op === 'salt') {
      const u = await user(a.email), f = (await st.get('f:' + a.email)) || { n: 0, t: 0 };
      return ok({ salt: u ? u.salt : '', locked: f.n >= 10 && now - f.t < 15 * 6e4 });
    }
    if (op === 'check') {
      const u = await user(a.email);
      if (!u || u.hash !== a.hash) {
        const f = (await st.get('f:' + a.email)) || { n: 0, t: 0 };
        await st.put('f:' + a.email, { n: now - f.t > 15 * 6e4 ? 1 : f.n + 1, t: now });
        return ok({ error: 'bad' });
      }
      await st.delete('f:' + a.email); return ok({ ok: 1 });
    }
    if (op === 'login') {
      const u = await user(a.email);
      if (!u || u.hash !== a.hash) {
        const f = (await st.get('f:' + a.email)) || { n: 0, t: 0 };
        await st.put('f:' + a.email, { n: now - f.t > 15 * 6e4 ? 1 : f.n + 1, t: now });
        return ok({ error: 'bad' });
      }
      await st.delete('f:' + a.email); await newSess(a.sess, a.email);
      return ok({ user: pub(u) });
    }
    if (op === 'who') {
      const s = await st.get('s:' + a.sess);
      if (!s || s.exp < now) { if (s) await st.delete('s:' + a.sess); return ok({}); }
      const u = await user(s.email); return ok(u ? { user: pub(u) } : {});
    }
    if (op === 'logout') { await st.delete('s:' + a.sess); return ok({ ok: 1 }); }
    if (op === 'forgot') {
      if (!(await user(a.email))) return ok({});
      await st.put('r:' + a.rt, { email: a.email, exp: now + 36e5 }); return ok({ ok: 1 });
    }
    if (op === 'reset') {
      const r = await st.get('r:' + a.rt);
      if (!r || r.exp < now) return ok({ error: 'expired' });
      const u = await user(r.email); if (!u) return ok({ error: 'expired' });
      u.salt = a.salt; u.hash = a.hash; await st.put('u:' + u.email, u); await st.delete('r:' + a.rt); await st.delete('f:' + u.email);
      await this.dropSessions(u.email); await newSess(a.sess, u.email);
      return ok({ user: pub(u) });
    }
    if (op === 'setpw') {
      const u = await user(a.email); u.salt = a.salt; u.hash = a.hash; await st.put('u:' + u.email, u);
      await this.dropSessions(u.email); await newSess(a.sess, u.email); return ok({ user: pub(u) });
    }
    if (op === 'cloud') { const u = await user(a.email); u.cloud = a.code; await st.put('u:' + u.email, u); return ok({ ok: 1 }); }
    if (op === 'delete') { const u = await user(a.email); if (u) { await st.delete(['u:' + u.email, 'i:' + u.id, 'f:' + u.email]); await this.dropSessions(u.email); } return ok({ ok: 1 }); }
    if (op === 'plan') {
      let email = a.id ? await st.get('i:' + a.id) : '';
      if (!email && a.customer) email = await st.get('c:' + a.customer);
      if (!email && a.email && (await user(a.email))) email = a.email;
      if (!email) { if (a.email && a.plan) await st.put('p:' + a.email, a.plan); return ok({ ok: 1, parked: !!a.email }); } // linked when they sign up
      const u = await user(email); if (!u) return ok({ ok: 1 });
      if (a.patch) {
        if (a.patch.evAt && u.plan && (u.plan.evAt || 0) > a.patch.evAt) return ok({ ok: 1, stale: 1 });
        if (a.patch.status === 'cancelled' && !a.patch.ends) { a.patch.ends = (u.plan && u.plan.renews) || new Date(Date.now() + 30 * 864e5).toISOString(); a.patch.renews = ''; }
        u.plan = Object.assign({}, u.plan || { status: 'incomplete', tier: 0 }, a.patch);
      }
      else if (u.plan && u.plan.sub === a.plan.sub && (u.plan.evAt || 0) > (a.plan.evAt || 0)) return ok({ ok: 1, stale: 1 }); // an older Stripe event arriving late
      else { const keepTier = u.plan && u.plan.sub === a.plan.sub && !a.plan.price ? u.plan.tier : null; u.plan = Object.assign({}, a.plan); if (keepTier != null) u.plan.tier = keepTier; }
      const c = u.plan.customer; if (c) await st.put('c:' + c, email);
      await st.put('u:' + email, u);
      return ok({ ok: 1 });
    }
    return ok({ error: 'op' });
  }
  async dropSessions(email) {
    const all = await this.st.list({ prefix: 's:' });
    const gone = [...all].filter(([, v]) => v.email === email).map(([k]) => k);
    while (gone.length) await this.st.delete(gone.splice(0, 128));
  }
}
