/* DRAKENSTEEL: things that need the forge's own website (the Cloudflare Worker).
 * Shared by the DM page and the player page (inlined by tools/build.js).
 * Everything here switches itself off on other hosts (the Claude page, a file,
 * a plain web server), so the pages work everywhere exactly as before.
 *
 *   SITE.ready      promise: the server's /api/health answer, or null
 *   SITE.relayUrl   the table's own encrypted relay (MQTT over WebSocket)
 *   SITE.cloudDb    encrypted cloud storage for a cloud code
 *   update banner   "A new version of the forge is ready" (version.json)
 *   app install     web app manifest + offline service worker
 */
var SITE = (function () {
  var S = { build: '__BUILD__', api: null };
  var web = /^https?:$/.test(location.protocol) && !(window.claude && typeof claude.use === 'function');
  var base = location.pathname.replace(/[^\/]*$/, '');
  S.web = web;
  S.ready = !web ? Promise.resolve(null) : fetch(base + 'api/health', { cache: 'no-store', credentials: 'omit' })
    .then(function (r) { return r.ok ? r.json() : null; })
    .then(function (j) { S.api = j && j.forge ? j : null; return S.api; })
    .catch(function () { return null; });

  /* ---- Error reports (filed privately by the site; off unless set up) ---- */
  S.report = function (msg, note) {
    if (!S.api || !S.api.report) return Promise.resolve({ ok: false, off: true });
    var page = /Player|\/(play|tv)(-[a-z]{2})?\/?$/i.test(location.pathname) ? (window.GF_TV ? 'TV' : 'Player') : 'DM';
    return fetch(base + 'api/report', { method: 'POST', credentials: 'omit', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ m: String(msg).slice(0, 600), note: String(note || '').slice(0, 400), page: page, v: S.build, ed: window.EDITION || '', ua: navigator.userAgent.slice(0, 160) }) })
      .then(function (r) { return r.json().catch(function () { return { ok: r.ok }; }); }).catch(function () { return { ok: false }; });
  };
  /* ---- License keys (sellable edition; off unless the site sets a store) ---- */
  S.license = function (key) {
    return fetch(base + 'api/license', { method: 'POST', credentials: 'omit', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ key: String(key || '') }) })
      .then(function (r) { return r.json(); }).catch(function () { return { ok: false, retry: true, why: 'The site could not be reached.' }; });
  };
  /* store links for the upgrade card: buy, renew/manage, trial days, promo text */
  var licInfoP = null;
  S.licenseInfo = function () {
    if (!licInfoP) licInfoP = !web ? Promise.resolve({}) : fetch(base + 'api/license', { cache: 'no-store', credentials: 'omit' })
      .then(function (r) { return r.ok ? r.json() : {}; }).catch(function () { return {}; });
    return licInfoP;
  };

/*@EB{*/  /* ---- Moving house: the old workers.dev address forwards to drakensteel.com ----
   * Saves live in each browser per address, so a browser with a forge at the old address is asked
   * once to carry it over (all its grandforge.* keys, sent page to page with postMessage). */
  var OLD_HOST = 'grandforge.grandforge-dndforge.workers.dev', NEW_ORIGIN = 'https://drakensteel.com';
  S.newPath = function (path, search) {
    var m = /\/(GrandForge|Player|forge|play|tv)(?:[.-]([a-z]{2}))?(?:\.html)?\/?$/i.exec(path || '/'), sp = new URLSearchParams(search || '');
    if (!m) return '/' + (search || '');
    var n = /^(g|f)/i.test(m[1]) ? 'forge' : /^tv$/i.test(m[1]) ? 'tv' : 'play';
    if (n === 'play' && sp.has('tv')) { n = 'tv'; sp.delete('tv'); }
    var q = sp.toString().replace(/=(?=&|$)/g, '');
    return '/' + n + (m[2] ? '-' + m[2].toLowerCase() : '') + (q ? '?' + q : '');
  };
  function ownKeys() { var o = {}; for (var i = 0; i < localStorage.length; i++) { var k = localStorage.key(i); if (k && k.indexOf('grandforge') === 0 && k !== 'grandforge.mirrorSeeded' && k !== 'grandforge.moved') o[k] = localStorage[k]; } return o; }
  S.moveTarget = function () { return NEW_ORIGIN + S.newPath(location.pathname, location.search) + location.hash; };
  if (location.hostname === OLD_HOST) (function () {
    var keys; try { keys = ownKeys(); } catch (e) { keys = {}; }
    var go = function () { location.replace(S.moveTarget()); };
    if (!Object.keys(keys).length || localStorage.getItem('grandforge.moved')) { go(); return; }
    function card() {
      var d = document.createElement('div'); d.id = 'gfMove';
      d.style.cssText = 'position:fixed;inset:0;z-index:2147483000;background:rgba(10,8,7,.94);display:flex;align-items:center;justify-content:center;padding:16px;font:16px system-ui,sans-serif;color:#f5e9d6';
      d.innerHTML = '<div style="max-width:480px;background:#1c1714;border:1px solid #b45309;border-radius:14px;padding:22px;box-shadow:0 10px 40px #000">' +
        '<div style="font:700 26px Georgia,serif;letter-spacing:.08em;color:#f59e0b">DRAKENSTEEL</div><div style="opacity:.75;margin-bottom:12px">Born of Dragonfire</div>' +
        '<p style="margin:0 0 10px">The forge has a new home: <b>drakensteel.com</b>. This address will stop working.</p>' +
        '<p style="margin:0 0 16px">Your forge is saved in this browser at the old address (' + Object.keys(keys).length + ' saved parts). Move it once and it is all there at the new address. Nothing is deleted here.</p>' +
        '<button id="gfMoveGo" style="font:inherit;font-weight:700;background:#b45309;color:#fff;border:0;border-radius:9px;padding:11px 16px;cursor:pointer;width:100%">🐉 Move my forge to drakensteel.com</button>' +
        '<div id="gfMoveMsg" style="margin-top:10px;min-height:1.3em;opacity:.85"></div>' +
        '<button id="gfMoveSkip" style="font:inherit;background:none;color:#d6c3a5;border:0;text-decoration:underline;cursor:pointer;margin-top:6px;padding:4px 0">Not now: keep using the old address</button></div>';
      document.body.appendChild(d);
      var msg = document.getElementById('gfMoveMsg');
      document.getElementById('gfMoveSkip').onclick = function () { d.remove(); };
      document.getElementById('gfMoveGo').onclick = function () {
        var w = window.open(NEW_ORIGIN + S.newPath(location.pathname, location.search) + '#gfmove', 'gfmove');
        if (!w) { msg.textContent = 'Your browser blocked the new tab. Allow pop-ups for this page and press the button again.'; return; }
        msg.textContent = 'Opening drakensteel.com…';
        var sent = false;
        window.addEventListener('message', function (e) {
          if (e.origin !== NEW_ORIGIN || !e.data || !e.data.gfmove) return;
          if (e.data.gfmove === 'ready' && !sent) { sent = true; msg.textContent = 'Copying your forge…'; w.postMessage({ gfmove: 'data', keys: ownKeys() }, NEW_ORIGIN); }
          else if (e.data.gfmove === 'done') { try { localStorage.setItem('grandforge.moved', String(Date.now())); } catch (x) {} msg.textContent = '✓ Moved (' + e.data.n + ' parts). This tab now goes to the new address.'; setTimeout(function () { location.replace(S.moveTarget()); }, 1500); }
          else if (e.data.gfmove === 'kept') { sent = false; msg.textContent = 'The new address already has a forge, and you chose to keep it. Nothing was copied.'; }
          else if (e.data.gfmove === 'fail') { sent = false; msg.textContent = 'Could not copy: ' + (e.data.why || 'unknown problem') + '. Use 💾 Backup to download a file instead.'; }
        });
      };
    }
    if (document.body) card(); else document.addEventListener('DOMContentLoaded', card);
  })();
  /* the new address, opened by the old one: take the forge it sends */
  if (location.origin === NEW_ORIGIN && /(^|#)gfmove$/.test(location.hash) && window.opener) (function () {
    history.replaceState(null, '', location.pathname + location.search);
    window.addEventListener('message', function (e) {
      if (e.origin !== 'https://' + OLD_HOST || !e.data || e.data.gfmove !== 'data') return;
      var src = e.source, keys = e.data.keys || {}, n = 0;
      try {
        var mine = Object.keys(ownKeys()).filter(function (k) { return !/^grandforge\.(lang|license|wnSeen|vol|sound|display)$/.test(k); });
        if (mine.length && !confirm('This browser already has a forge at drakensteel.com. Replace it with the one from the old address?')) { src.postMessage({ gfmove: 'kept' }, e.origin); return; }
        Object.keys(keys).forEach(function (k) { if (k.indexOf('grandforge') === 0 && typeof keys[k] === 'string') { localStorage[k] = keys[k]; n++; } });
        localStorage.removeItem('grandforge.mirrorSeeded');
        src.postMessage({ gfmove: 'done', n: n }, e.origin);
        setTimeout(function () { location.reload(); }, 400);
      } catch (x) { src.postMessage({ gfmove: 'fail', why: String(x && x.name === 'QuotaExceededError' ? 'this browser is out of space' : x) }, e.origin); }
    });
    window.opener.postMessage({ gfmove: 'ready' }, 'https://' + OLD_HOST);
  })();
/*}@EB*/
  /* ---- Own relay -------------------------------------------------- */
  S.relayUrl = function (topic) {
    if (!S.api || !S.api.relay) return '';
    var room = String(topic).split('/').pop();
    if (!/^[0-9a-f]{32}$/.test(room)) return '';
    return (location.protocol === 'https:' ? 'wss:' : 'ws:') + '//' + location.host + base + 'mqtt/' + room;
  };

  /* ---- Update banner ---------------------------------------------- */
  var shown = false;
  function banner() {
    if (shown || !document.body) return; shown = true;
    var d = document.createElement('div');
    d.id = 'siteUpd';
    d.setAttribute('role', 'status');
    d.style.cssText = 'position:fixed;left:50%;bottom:14px;transform:translateX(-50%);z-index:99999;background:#1c1917;color:#fde68a;border:1px solid #b45309;border-radius:12px;padding:10px 14px;box-shadow:0 6px 24px #000a;display:flex;gap:10px;align-items:center;font:14px/1.3 system-ui,sans-serif;max-width:94vw';
    d.innerHTML = '<span>✨ A new version of the forge is ready.</span>';
    var b = document.createElement('button');
    b.textContent = 'Reload';
    b.style.cssText = 'background:#b45309;color:#fff;border:0;border-radius:8px;padding:6px 12px;font-weight:700;cursor:pointer';
    b.onclick = function () {
      b.textContent = 'Updating…'; b.disabled = true;
      var done = function () { location.reload(); };
      var clear = ('caches' in window) ? caches.keys().then(function (ks) { return Promise.all(ks.map(function (k) { return caches.delete(k); })); }).catch(function () {}) : Promise.resolve();
      var upd = (navigator.serviceWorker && navigator.serviceWorker.getRegistration) ? navigator.serviceWorker.getRegistration().then(function (r) { return r && r.update(); }).catch(function () {}) : Promise.resolve();
      Promise.all([clear, upd]).then(done, done); setTimeout(done, 3000);
    };
    var x = document.createElement('button');
    x.textContent = 'Later';
    x.style.cssText = 'background:none;color:#a8a29e;border:0;cursor:pointer';
    x.onclick = function () { d.remove(); };
    d.appendChild(b); d.appendChild(x);
    document.body.appendChild(d);
  }
  function checkVersion() {
    if (!web || shown || S.build.indexOf('__') === 0) return;
    fetch(base + 'version.json?t=' + Date.now(), { cache: 'no-store', credentials: 'omit' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (j) { if (j && typeof j.v === 'string' && j.v && j.v !== S.build) banner(); })
      .catch(function () {});
  }
  S.checkVersion = checkVersion;
  if (web) {
    setTimeout(checkVersion, 20000);
    setInterval(checkVersion, 5 * 60000);
    document.addEventListener('visibilitychange', function () { if (!document.hidden) checkVersion(); });
  }

  /* ---- App install (manifest + service worker) -------------------- */
  S.installApp = function (manifest) {
    if (!web) return;
    try {
      var l = document.createElement('link'); l.rel = 'manifest'; l.href = base + manifest; document.head.appendChild(l);
      var t = document.createElement('meta'); t.name = 'theme-color'; t.content = '#1c1917'; document.head.appendChild(t);
      var a = document.createElement('link'); a.rel = 'apple-touch-icon'; a.href = base + 'icons/app-192.png'; document.head.appendChild(a);
    } catch (e) {}
    if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
      addEventListener('load', function () { navigator.serviceWorker.register(base + 'sw.js', { scope: base, updateViaCache: 'none' }).catch(function () {}); });
    }
  };

  /* ---- Cloud saves ------------------------------------------------- */
  // A cloud code like FORGE-7KQ2-M9XP-4TCW-H3RV (about 100 random bits). The
  // browser turns it into a hidden space id, a scrambling key and a name key;
  // the server only ever stores scrambled pieces under scrambled names.
  var CODE_A = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  S.newCloudCode = function () {
    var r = crypto.getRandomValues(new Uint8Array(20)), s = '';
    for (var i = 0; i < 20; i++) { s += CODE_A[r[i] % CODE_A.length]; if (i % 4 === 3 && i < 19) s += '-'; }
    return 'FORGE-' + s;
  };
  S.cleanCode = function (c) {
    var t = String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (t.indexOf('FORGE') === 0) t = t.slice(5);
    if (t.length !== 20 || /[^ABCDEFGHJKMNPQRSTUVWXYZ23456789]/.test(t)) return '';
    return 'FORGE-' + t.replace(/(.{4})(?!$)/g, '$1-');
  };
  S.cloudCode = function () { try { return S.cleanCode(localStorage.getItem('grandforge.cloudCode')); } catch (e) { return ''; } };
  S.setCloudCode = function (c) { try { if (c) localStorage.setItem('grandforge.cloudCode', c); else localStorage.removeItem('grandforge.cloudCode'); } catch (e) {} };

  var keysFor = {};
  function cloudKeys(code) {
    if (keysFor[code]) return keysFor[code];
    return keysFor[code] = (async function () {
      var te = new TextEncoder();
      var raw = await crypto.subtle.importKey('raw', te.encode(code), 'PBKDF2', false, ['deriveBits', 'deriveKey']);
      var p = function (salt) { return { name: 'PBKDF2', salt: te.encode(salt), iterations: 150000, hash: 'SHA-256' }; };
      var bits = new Uint8Array(await crypto.subtle.deriveBits(p('grandforge-cloud-space-v1'), raw, 256));
      var key = await crypto.subtle.deriveKey(p('grandforge-cloud-key-v1'), raw, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
      var nameKey = await crypto.subtle.deriveKey(p('grandforge-cloud-name-v1'), raw, { name: 'HMAC', hash: 'SHA-256', length: 256 }, false, ['sign']);
      return { space: Array.from(bits).map(function (x) { return (x < 16 ? '0' : '') + x.toString(16); }).join(''), key: key, nameKey: nameKey };
    })();
  }
  async function docName(K, name) {
    var sig = new Uint8Array(await crypto.subtle.sign('HMAC', K.nameKey, new TextEncoder().encode(name)));
    return Array.from(sig.subarray(0, 20)).map(function (x) { return (x < 16 ? '0' : '') + x.toString(16); }).join('');
  }
  function err(code) { var e = new Error(code); e.code = code; return e; }
  // The same small interface as Claude's database: collection(path).doc(id).set(obj) / .get().
  S.cloudDb = function (code) {
    var url = function (K, n) { return base + 'api/cloud/' + K.space + '/' + n; };
    return {
      collection: function (path) {
        return {
          doc: function (id) {
            return {
              set: async function (obj) {
                var K = await cloudKeys(code), n = await docName(K, path + '|' + id);
                var iv = crypto.getRandomValues(new Uint8Array(12));
                var ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: iv }, K.key, new TextEncoder().encode(JSON.stringify(obj))));
                var body = new Uint8Array(12 + ct.length); body.set(iv); body.set(ct, 12);
                var r = await fetch(url(K, n), { method: 'PUT', body: body, credentials: 'omit', headers: { 'Content-Type': 'application/octet-stream' } });
                if (!r.ok) throw err(r.status === 507 ? 'space_full' : r.status === 413 ? 'too_big' : 'http_' + r.status);
              },
              get: async function () {
                var K = await cloudKeys(code), n = await docName(K, path + '|' + id);
                var r = await fetch(url(K, n), { cache: 'no-store', credentials: 'omit' });
                if (r.status === 404) return { exists: false, data: function () { return null; } };
                if (!r.ok) throw err('http_' + r.status);
                var b = new Uint8Array(await r.arrayBuffer()), obj;
                try { obj = JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.subarray(0, 12) }, K.key, b.subarray(12)))); }
                catch (e) { throw err('wrong_code'); }
                return { exists: true, data: function () { return obj; } };
              }
            };
          }
        };
      }
    };
  };
  /* ---- Item share links (the whole item lives in the link) -------- */
  var SHARE_KEYS = ['name','ti','tier','forge','work','lv','wt','mt','rar','c','tx','id','pw','gr','ech','curse','say','who'];
  S.b64u = function (b) { var s = ''; for (var i = 0; i < b.length; i += 8192) s += String.fromCharCode.apply(null, b.subarray(i, i + 8192)); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
  S.ub64u = function (t) { var s = atob(t.replace(/-/g, '+').replace(/_/g, '/')); var b = new Uint8Array(s.length); for (var i = 0; i < s.length; i++) b[i] = s.charCodeAt(i); return b; };
  S.zip = function (t, un) { var cs = un ? new DecompressionStream('deflate-raw') : new CompressionStream('deflate-raw'); return new Response(new Blob([t]).stream().pipeThrough(cs)).arrayBuffer().then(function (a) { return new Uint8Array(a); }); };
  S.shareUrl = function (it) {
    var o = {}; SHARE_KEYS.forEach(function (k) { if (it[k] != null && it[k] !== '') o[k] = it[k]; });
    var site = web ? location.origin + base : 'https://drakensteel.com/';
    var pg = !web || /\/(forge|play|tv)(-[a-z]{2})?\/?$/.test(location.pathname) ? 'play' : 'Player.html';
    return S.zip(JSON.stringify(o)).then(function (z) { return site + pg + '#see=z' + S.b64u(z); });
  };
  S.share = function (it, toast) {
    return S.shareUrl(it).then(function (u) {
      if (navigator.share && /Mobi|Android|iPhone|iPad/.test(navigator.userAgent)) return navigator.share({ title: it.name, url: u }).catch(function () {});
      return navigator.clipboard.writeText(u).then(function () { toast('🔗 Link copied: anyone can open it to see this item'); });
    }).catch(function () { toast('Could not make a link', true); });
  };
  // ---- Item voices: read a line aloud with the browser's own speech (no server) ----
  // Each essence gives a voice its own pitch and pace; the item's name picks one of the installed voices.
  var VOICE_ESS = { flame: [0.95, 1.12], shadow: [0.55, 0.82], radiant: [1.3, 1.0], storm: [1.05, 1.25], tide: [0.9, 0.9], stone: [0.5, 0.78],
    iron: [0.7, 0.9], life: [1.15, 1.0], doom: [0.45, 0.75], luck: [1.25, 1.18], dream: [1.2, 0.85], void: [0.4, 0.7], time: [0.75, 0.8],
    spirit: [1.1, 0.88], crown: [0.8, 0.92], chaos: [1.4, 1.3], truth: [0.95, 0.9], rot: [0.6, 0.85], frost: [1.0, 0.95], song: [1.35, 1.05] };
  function hs(t) { var h = 7; t = String(t || ''); for (var i = 0; i < t.length; i++) h = (h * 31 + t.charCodeAt(i)) >>> 0; return h; }
  S.voiceOn = function () { try { return localStorage.getItem('grandforge.voice') !== 'off'; } catch (e) { return true; } };
  S.voiceSet = function (v) { try { localStorage.setItem('grandforge.voice', v ? 'on' : 'off'); } catch (e) {} if (!v) try { speechSynthesis.cancel(); } catch (e) {} };
  S.speak = function (text, ess, who, force) {
    if (!force && !S.voiceOn()) return false;
    if (!('speechSynthesis' in window) || typeof SpeechSynthesisUtterance === 'undefined') return false;
    try {
      var t = String(text || '').replace(/[*_>#`]/g, '').trim(); if (!t) return false;
      var u = new SpeechSynthesisUtterance(t.slice(0, 300)), P = VOICE_ESS[ess] || [0.6 + (hs(ess) % 80) / 100, 0.8 + (hs(ess + 'r') % 40) / 100];
      var V = (speechSynthesis.getVoices() || []).filter(function (v) { return /^en/i.test(v.lang); });
      if (V.length) u.voice = V[hs(who || t) % V.length];
      u.pitch = P[0]; u.rate = P[1]; u.volume = 1;
      speechSynthesis.cancel(); speechSynthesis.speak(u); return true;
    } catch (e) { return false; }
  };
  // Enchantments for item slots (both pages use this one list; a player's request names one by its place in it)
  S.ENCH = [
 {id:'keen',n:'Keen',i:'🗡',c:6,e:'Critical hits on a 19 or 20.',f:['weapon']},
 {id:'return',n:'Returning',i:'↩',c:4,e:'When thrown, it flies back to your hand.',f:['weapon','ranged']},
 {id:'warn',n:'Warning',i:'⚠',c:5,e:'You cannot be surprised while you carry it, and you add +1 to initiative.'},
 {id:'light',n:'Glowing',i:'💡',c:2,e:'On a word it sheds bright light for 20 ft and dim light for 20 more.'},
 {id:'bane',n:'Bane-touched',i:'☠',c:5,e:'Pick a creature type when the slot is filled: +1d6 damage against it.',f:['weapon','ranged']},
 {id:'swift',n:'Swift',i:'💨',c:4,e:'+5 ft speed, and Disengage as a bonus action once per short rest.'},
 {id:'ward',n:'Warding',i:'🛡',c:5,e:'Once per short rest, +2 AC against one attack (reaction).',f:['armor','arcane']},
 {id:'sure',n:'Sure-footed',i:'🦶',c:3,e:'Advantage on saves against being knocked prone or pushed.',f:['armor']},
 {id:'cold',n:'Weather-proof',i:'🧥',c:2,e:'You ignore extreme heat and cold.',f:['armor']},
 {id:'echo',n:'Echoing',i:'🔁',c:6,e:'Once per long rest, a cantrip you cast through it happens twice.',f:['arcane']},
 {id:'mind',n:'Clear-minded',i:'🧠',c:4,e:'Advantage on Concentration saves.',f:['arcane','armor']},
 {id:'bind',n:'Bound',i:'🔗',c:3,e:'You can call it to your hand as a bonus action from 30 ft.'},
 {id:'hidden',n:'Hidden',i:'👁',c:3,e:'It looks like a plain, worthless item until you speak its name.'},
 {id:'mend',n:'Self-mending',i:'🩹',c:2,e:'It repairs itself at dawn and cannot rust or rot.'},
 {id:'heal',n:'Life-drinking',i:'🩸',c:7,e:'Once per turn, when you drop a creature to 0 hit points with it, regain 1d6 hit points.',f:['weapon','ranged']},
 {id:'lucky',n:'Lucky',i:'🍀',c:7,e:'Once per long rest, reroll one d20 you just rolled.'}];
  S.installApp(/grandforge/i.test(location.pathname) ? 'manifest-dm.webmanifest' : 'manifest-player.webmanifest');
  return S;
})();
