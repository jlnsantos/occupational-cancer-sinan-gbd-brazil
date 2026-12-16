// Razao notificado/esperado pelo ano de diagnostico (sensibilidade). Imprime e grava so agregados.
// Uso: node ano-diagnostico.js <pasta com SINAN_CANC_<ano>_BRUTO.csv> <pasta resultados_oe>
const fs = require('fs'), path = require('path');
const [DIR, OE] = process.argv.slice(2);
function parseCSV(txt) { txt = txt.replace(/^﻿/, ''); const rows = []; let row = [], f = '', q = false;
  for (let i = 0; i < txt.length; i++) { const c = txt[i];
    if (q) { if (c === '"') { if (txt[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; }
    else if (c === '"') q = true; else if (c === ',') { row.push(f); f = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && txt[i + 1] === '\n') i++; row.push(f); rows.push(row); row = []; f = ''; } else f += c; }
  if (f !== '' || row.length) { row.push(f); rows.push(row); }
  const h = rows.shift().map(x => x.trim()); return rows.filter(r => r.length > 1).map(r => Object.fromEntries(h.map((k, i) => [k, (r[i] || '').trim()]))); }
const sp = l => { const o = []; let c = '', q = false; for (const ch of l) { if (ch === '"') q = !q; else if (ch === ',' && !q) { o.push(c); c = ''; } else c += ch; } o.push(c); return o; };
const lerOE = n => fs.readFileSync(path.join(OE, `oe_${n}.csv`), 'utf8').replace(/^﻿/, '').trim().split('\n').slice(1).map(sp);
const cid = x => { const m = String(x || '').toUpperCase().replace(/[. ]/g, '').match(/^([A-Z])(\d{2})/); return m ? m[1] + m[2] : null; };
const SIT = { C33:'Pulmao',C34:'Pulmao',C45:'Mesotelioma',C32:'Laringe',C56:'Ovario',C91:'Leucemia',C92:'Leucemia',C93:'Leucemia',C94:'Leucemia',C95:'Leucemia',C64:'Rim',C65:'Rim',C11:'Nasofaringe' };
const AM = new Set(['Pulmao', 'Mesotelioma', 'Laringe', 'Ovario']);
const per = a => a <= 2012 ? '2007-2012' : a <= 2018 ? '2013-2018' : '2019-2023';
const vistos = new Set(), M = [];
for (let a = 2007; a <= 2023; a++) for (const r of parseCSV(fs.readFileSync(path.join(DIR, `SINAN_CANC_${a}_BRUTO.csv`), 'utf8'))) {
  const k = JSON.stringify(r); if (vistos.has(k)) continue; vistos.add(k); r._ano = a;
  if (SIT[cid(r.DIAG_ESP)] && ['M', 'F'].includes(r.CS_SEXO)) M.push(r); }
const ad = r => { const m = String(r.DT_DIAG || '').match(/^(\d{4})/); return m ? +m[1] : null; };
console.log('pareados com sexo conhecido', M.length, '| sem data de diagnostico', M.filter(r => !ad(r)).length,
  '| diagnostico antes de 2007', M.filter(r => ad(r) && ad(r) < 2007).length, '| diagnostico depois do ano do arquivo', M.filter(r => ad(r) > r._ano).length);
const lag = M.filter(r => ad(r)).map(r => r._ano - ad(r));
const pc = (arr, p) => { const s = [...arr].sort((a, b) => a - b); return s[Math.floor((s.length - 1) * p)]; };
for (const pp of ['2007-2012', '2013-2018', '2019-2023']) { const L = M.filter(r => ad(r) && per(r._ano) === pp).map(r => r._ano - ad(r)); console.log('intervalo notificacao-diagnostico (anos)', pp, 'mediana', pc(L, .5), 'p75', pc(L, .75), '| >=2 anos', L.filter(x => x >= 2).length, 'de', L.length); }
const out = [];
const linha = (grupo, n, e) => { const esp = +e[3], li = +e[4], ls = +e[5]; return [grupo, n, esp.toFixed(1), (100 * n / esp).toFixed(2), (100 * n / ls).toFixed(2), (100 * n / li).toFixed(2), (100 * +e[1] / esp).toFixed(2)]; };
for (const [rot, filtro, arqP, arqA] of [['7 sitios', r => true, 'br_periodo', 'br_ano'], ['4 sitios', r => AM.has(SIT[cid(r.DIAG_ESP)]), 'br4_periodo', null]]) {
  const B = M.filter(filtro);
  const dentro = B.filter(r => ad(r) >= 2007 && ad(r) <= 2023);
  console.log(`\n== ${rot}: diagnostico em 2007-2023 ${dentro.length} de ${B.length}`);
  for (const e of lerOE(arqP)) { const n = dentro.filter(r => per(ad(r)) === e[0]).length; const l = linha(e[0], n, e); out.push([rot, 'periodo', ...l]); console.log(l.join('  ')); }
  const tot = rot === '7 sitios' ? lerOE('br_total')[0] : lerOE('br4_total')[0];
  { const l = linha('2007-2023', dentro.length, tot); out.push([rot, 'total', ...l]); console.log(l.join('  ')); }
  if (arqA) for (const e of lerOE(arqA)) { const n = dentro.filter(r => ad(r) === +e[0]).length; const l = linha(e[0], n, e); out.push([rot, 'ano', ...l]); console.log(l.join('  ')); }
}
const cab = ['sitios', 'nivel', 'grupo', 'notificados_por_ano_diagnostico', 'esperado', 'razao_pct', 'razao_li', 'razao_ls', 'razao_pct_por_ano_notificacao'];
fs.writeFileSync(path.join(OE, 'oe_ano_diagnostico.csv'), '﻿' + [cab.join(','), ...out.map(r => r.map((v, i) => i < 3 ? `"${v}"` : v).join(','))].join('\n'));
console.log('\ngravado oe_ano_diagnostico.csv');
