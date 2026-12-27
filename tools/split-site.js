#!/usr/bin/env node
/* Site-only step: move large inline scripts of the forge pages into separate,
 * content-hashed files so browsers can keep them compiled between visits.
 * DM code goes to /dm/ (behind the same password as the DM page), the
 * players' page code to /p/.   node tools/split-site.js <site-folder>        */
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const site = process.argv[2]; if (!site) { console.error('usage: split-site.js <site-folder>'); process.exit(1); }
function split(page, dir, min) {
  const file = path.join(site, page), out = path.join(site, dir);
  fs.mkdirSync(out, { recursive: true });
  for (const f of fs.readdirSync(out)) if (/^[a-f0-9]{16}\.js$/.test(f)) fs.unlinkSync(path.join(out, f));
  let html = fs.readFileSync(file, 'utf8'), n = 0, bytes = 0;
  html = html.replace(/<script>([\s\S]*?)<\/script>/g, (all, js) => {
    if (js.length < min) return all;
    const h = crypto.createHash('sha256').update(js).digest('hex').slice(0, 16);
    fs.writeFileSync(path.join(out, h + '.js'), js); n++; bytes += js.length;
    return '<script src="' + dir + '/' + h + '.js"></script>';
  });
  fs.writeFileSync(file, html);
  console.log(page + ': ' + n + ' scripts (' + Math.round(bytes / 1024) + ' KB) moved to /' + dir + '/; page now ' + Math.round(Buffer.byteLength(html) / 1024) + ' KB');
}
split('GrandForge.html', 'dm', 30000);
split('Player.html', 'p', 30000);
