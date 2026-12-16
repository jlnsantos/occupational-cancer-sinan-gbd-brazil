// Conta notificações C38.4 (neoplasia maligna da pleura) por sexo, com a mesma deduplicação da análise principal,
// para o numerador da sensibilidade do SIM com C45 mais C38.4. Imprime só agregados.
// Uso: node c384-notificacoes.js <pasta com SINAN_CANC_<ano>_BRUTO.csv>
const fs = require('fs'), path = require('path');
const DIR = process.argv[2];
function parseCSV(txt) { txt = txt.replace(/^\uFEFF/, ''); const rows = []; let row = [], f = '', q = false;
  for (let i = 0; i < txt.length; i++) { const c = txt[i];
    if (q) { if (c === '"') { if (txt[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; }
    else if (c === '"') q = true; else if (c === ',') { row.push(f); f = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && txt[i + 1] === '\n') i++; row.push(f); rows.push(row); row = []; f = ''; } else f += c; }
  if (f !== '' || row.length) { row.push(f); rows.push(row); }
  const h = rows.shift().map(x => x.trim()); return { h, d: rows.filter(r => r.length > 1).map(r => Object.fromEntries(h.map((k, i) => [k, (r[i] || '').trim()]))) }; }
const o = {};
for (let a = 2007; a <= 2023; a++) { const { h, d } = parseCSV(fs.readFileSync(path.join(DIR, `SINAN_CANC_${a}_BRUTO.csv`), 'utf8'));
  const cols = h.slice(0, h.indexOf('ANO_ARQ')); const v = new Set();
  for (const r of d) { const k = cols.map(c => r[c]).join('\u0001'); if (v.has(k)) continue; v.add(k);
    const c = String(r.DIAG_ESP).toUpperCase().replace(/[. ]/g, '');
    if (c.startsWith('C38')) { const g = (c.startsWith('C384') ? 'C38.4' : c.slice(0, 4) || 'C38') + '|' + r.CS_SEXO; o[g] = (o[g] || 0) + 1; } } }
console.log(o);
