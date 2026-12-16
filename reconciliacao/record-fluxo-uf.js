// Itens do RECORD: numeros do fluxograma de selecao e concordancia entre UF de residencia (SG_UF)
// e UF da unidade notificadora (SG_UF_NOT). Imprime e grava so agregados.
// Uso: node record-fluxo-uf.js <pasta com SINAN_CANC_<ano>_BRUTO.csv> <pasta resultados_oe>
const fs = require('fs'), path = require('path');
const [DIR, OE] = process.argv.slice(2);
function parseCSV(txt) { txt = txt.replace(/^﻿/, ''); const rows = []; let row = [], f = '', q = false;
  for (let i = 0; i < txt.length; i++) { const c = txt[i];
    if (q) { if (c === '"') { if (txt[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; }
    else if (c === '"') q = true; else if (c === ',') { row.push(f); f = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && txt[i + 1] === '\n') i++; row.push(f); rows.push(row); row = []; f = ''; } else f += c; }
  if (f !== '' || row.length) { row.push(f); rows.push(row); }
  const h = rows.shift().map(x => x.trim()); return rows.filter(r => r.length > 1).map(r => Object.fromEntries(h.map((k, i) => [k, (r[i] || '').trim()]))); }
const cid = x => { const m = String(x || '').toUpperCase().replace(/[. ]/g, '').match(/^([A-Z])(\d{2})/); return m ? m[1] + m[2] : null; };
const SIT = { C33:'Pulmao',C34:'Pulmao',C45:'Mesotelioma',C32:'Laringe',C56:'Ovario',C91:'Leucemia',C92:'Leucemia',C93:'Leucemia',C94:'Leucemia',C95:'Leucemia',C64:'Rim',C65:'Rim',C11:'Nasofaringe' };
const UF = { 11:'RO',12:'AC',13:'AM',14:'RR',15:'PA',16:'AP',17:'TO',21:'MA',22:'PI',23:'CE',24:'RN',25:'PB',26:'PE',27:'AL',28:'SE',29:'BA',31:'MG',32:'ES',33:'RJ',35:'SP',41:'PR',42:'SC',43:'RS',50:'MS',51:'MT',52:'GO',53:'DF' };
const uf = x => UF[String(x || '').slice(0, 2)] || null;
let bruto = 0; const vistos = new Set(), T = [];
for (let a = 2007; a <= 2023; a++) for (const r of parseCSV(fs.readFileSync(path.join(DIR, `SINAN_CANC_${a}_BRUTO.csv`), 'utf8'))) {
  bruto++; const k = JSON.stringify(r); if (vistos.has(k)) continue; vistos.add(k); T.push(r); }
const c3 = r => cid(r.DIAG_ESP);
const semCid = T.filter(r => !c3(r)).length;
const malig = T.filter(r => { const c = c3(r); return c && c[0] === 'C' && +c.slice(1) <= 97; });
const outrosCid = T.length - semCid - malig.length;
const sete = malig.filter(r => SIT[c3(r)]);
const M = sete.filter(r => ['M', 'F'].includes(r.CS_SEXO));
const out = [];
const p = (rot, v) => { out.push([rot, v]); console.log(rot.padEnd(62), v); };
p('registros brutos', bruto); p('sem duplicata identica', T.length);
p('diagnostico especifico vazio ou sem codigo CID-10 valido', semCid); p('codigo CID-10 fora de C00-C97', outrosCid);
p('C00-C97', malig.length); p('C00-C97 fora dos sete sitios', malig.length - sete.length);
p('sete sitios', sete.length); p('sete sitios com sexo ignorado', sete.length - M.length); p('sete sitios com sexo conhecido (analise)', M.length);
for (const [rot, B] of [['todas', T], ['pareadas', M]]) {
  const semRes = B.filter(r => !uf(r.SG_UF)).length, semNot = B.filter(r => !uf(r.SG_UF_NOT)).length;
  const ambos = B.filter(r => uf(r.SG_UF) && uf(r.SG_UF_NOT)), igual = ambos.filter(r => uf(r.SG_UF) === uf(r.SG_UF_NOT)).length;
  p(`${rot}: UF de residencia ausente`, semRes); p(`${rot}: UF de notificacao ausente`, semNot);
  p(`${rot}: com as duas UF`, ambos.length); p(`${rot}: mesma UF`, igual); p(`${rot}: % mesma UF`, (100 * igual / ambos.length).toFixed(1));
}
// contagem por UF nos dois criterios, so nas pareadas
const cr = {}, cn = {};
for (const r of M) { const a = uf(r.SG_UF), b = uf(r.SG_UF_NOT); if (a) cr[a] = (cr[a] || 0) + 1; if (b) cn[b] = (cn[b] || 0) + 1; }
const linhas = Object.values(UF).map(u => [u, cr[u] || 0, cn[u] || 0, (cn[u] || 0) - (cr[u] || 0)]);
const dif = linhas.filter(l => l[3] !== 0).sort((x, y) => Math.abs(y[3]) - Math.abs(x[3]));
console.log('\nUF com contagem diferente (residencia, notificacao, diferenca):'); for (const l of dif) console.log(' ', l.join('  '));
p('UF com a mesma contagem nos dois criterios', linhas.length - dif.length);
p('UF com zero por residencia e >0 por notificacao', linhas.filter(l => l[1] === 0 && l[2] > 0).length);
p('UF com >0 por residencia e zero por notificacao', linhas.filter(l => l[1] > 0 && l[2] === 0).length);
fs.writeFileSync(path.join(OE, 'record_fluxo_uf.csv'), '﻿' + ['"indicador",valor', ...out.map(r => `"${r[0]}",${r[1]}`)].join('\n'));
fs.writeFileSync(path.join(OE, 'record_uf_residencia_notificacao.csv'), '﻿' + ['"uf",residencia,notificacao,diferenca', ...linhas.map(l => `"${l[0]}",${l[1]},${l[2]},${l[3]}`)].join('\n'));
