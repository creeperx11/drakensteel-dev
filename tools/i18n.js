/* Translations for the Grand Forge.
 *
 *   node tools/i18n.js segs <crawl.json>   adds every new piece of shown text to tools/i18n/src/NNN.txt
 *   node tools/i18n.js stats [es]           how much is translated
 *
 * tools/i18n/src/NNN.txt holds English pieces, one per line (digits written as #).
 * tools/i18n/<lang>/NNN.txt holds "line<TAB>translation" for the same file.
 * tools/i18n/<lang>-pat.json holds sentence shapes: [[regex, replacement], ...].
 * build.js calls load(lang) and builds GrandForge.<lang>.html and Player.<lang>.html. */
const fs = require('fs'), path = require('path');
const DIR = path.join(__dirname, 'i18n');
const RT = fs.readFileSync(path.join(__dirname, 'i18n-rt.js'), 'utf8');
const gfStrip = new Function(RT.match(/function gfStrip[^\n]*/)[0] + ';return gfStrip')();
const gfSplit = new Function(RT.match(/function gfSplit[^\n]*/)[0] + ';return gfSplit')();
const IFUSES = /^If (.+?) uses (.+?): (.+)$/;

function leaves(s, out) {
  s = gfStrip(String(s).replace(/\s+/g, ' ').trim())[1];
  if (!s || !/[A-Za-z]{2}/.test(s)) return;
  let m = IFUSES.exec(s);
  if (m) { leaves(m[1], out); leaves(m[2], out); leaves(m[3], out); return }
  const parts = gfSplit(s);
  if (parts.length > 1) { parts.forEach((p, i) => { if (!(i % 2)) leaves(p, out) }); return }
  m = /^([A-Z][\w' \-\/]{1,40}): (.+)$/.exec(s);
  if (m) { leaves(m[1], out); leaves(m[2], out); return }
  const k = s.replace(/\d+/g, '#');
  if (k.length > 1 && k.length < 1500) out.add(k);
}

function srcFiles() { const d = path.join(DIR, 'src'); return fs.existsSync(d) ? fs.readdirSync(d).filter(f => /^\d+\.txt$/.test(f)).sort() : [] }
function readSrc(f) { return fs.readFileSync(path.join(DIR, 'src', f), 'utf8').split('\n').filter((l, i, a) => i < a.length - 1 || l) }
function known() { const s = new Set(); srcFiles().forEach(f => readSrc(f).forEach(l => s.add(l))); return s }

function load(lang) {
  const dict = {}, bad = []; let n = 0, total = 0;
  srcFiles().forEach(f => {
    const en = readSrc(f); total += en.length;
    const p = path.join(DIR, lang, f); if (!fs.existsSync(p)) return;
    fs.readFileSync(p, 'utf8').split('\n').forEach(l => {
      const m = /^(\d+)\t(.*)$/.exec(l); if (!m) return;
      const k = en[+m[1] - 1], v = m[2].trim(); if (!k || !v) return;
      if ((k.match(/#/g) || []).length !== (v.match(/#/g) || []).length) { bad.push(f + ':' + m[1]); return }
      dict[k] = v; n++;
    });
  });
  let pat = []; const pp = path.join(DIR, lang + '-pat.json'); if (fs.existsSync(pp)) pat = JSON.parse(fs.readFileSync(pp, 'utf8'));
  return { dict, pat, n, total, bad };
}

if (require.main === module) {
  const [cmd, arg] = process.argv.slice(2);
  if (cmd === 'segs') {
    const C = JSON.parse(fs.readFileSync(arg, 'utf8')), have = known(), order = [];
    // phones and the TV first, then short DM text (buttons, menus), then the rest
    const groups = [[...(C.pl || []), ...(C.tv || [])], (C.dm || []).filter(t => t.split(' ').length <= 8), C.dm || []];
    const seen = new Set(have);
    groups.forEach(g => { const s = new Set(); g.forEach(t => leaves(t, s)); [...s].sort().forEach(k => { if (!seen.has(k)) { seen.add(k); order.push(k) } }) });
    let next = srcFiles().length ? +srcFiles().slice(-1)[0].slice(0, 3) + 1 : 1;
    fs.mkdirSync(path.join(DIR, 'src'), { recursive: true });
    for (let i = 0; i < order.length; i += 400) {
      fs.writeFileSync(path.join(DIR, 'src', String(next++).padStart(3, '0') + '.txt'), order.slice(i, i + 400).join('\n') + '\n');
    }
    console.log('new pieces', order.length, 'files now', srcFiles().length);
  } else if (cmd === 'stats') {
    const L = load(arg || 'es');
    console.log((arg || 'es') + ': ' + L.n + ' of ' + L.total + ' pieces (' + Math.round(L.n * 100 / Math.max(1, L.total)) + '%)' + (L.bad.length ? ', ' + L.bad.length + ' with the wrong number of #: ' + L.bad.slice(0, 10).join(' ') : ''));
  }
}
module.exports = { load, leaves, RT };
