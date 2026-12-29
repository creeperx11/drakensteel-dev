/* How much of the shown text a translation covers: node tools/i18n-cov.js <crawl.json> [lang]
 * The crawl is the text the pages show (from a browser run); every text is put through the
 * same translation layer the pages use, and the ones that come out unchanged are listed. */
const fs = require('fs'), path = require('path'), I = require('./i18n.js');
const [file, lang = 'es'] = process.argv.slice(2), C = JSON.parse(fs.readFileSync(file, 'utf8')), L = I.load(lang);
const win = { GF_LANG: lang, GF_DICT: L.dict, GF_PAT: L.pat };
const tr = new Function('window', 'document', 'CanvasRenderingContext2D', 'speechSynthesis', I.RT + ';return gfT')(win, { body: null, addEventListener() {} }, function () {}, undefined);
for (const g of Object.keys(C)) {
  let n = 0, w = 0, lw = 0; const left = [];
  C[g].forEach(t => { const x = t.replace(/#/g, '7'); const words = t.split(' ').length; w += words; if (tr(x) === x) { n++; lw += words; left.push(t) } });
  console.log(g + ': ' + (C[g].length - n) + ' of ' + C[g].length + ' texts translated, ' + Math.round((w - lw) * 100 / w) + '% of words');
  if (process.env.SHOW) console.log('  left: ' + left.slice(0, +process.env.SHOW).join(' | '));
}
