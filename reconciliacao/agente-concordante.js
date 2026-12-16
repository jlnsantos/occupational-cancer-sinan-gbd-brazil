// Conta, entre as notificacoes pareadas aos sete sitios do GBD, as que marcam (=1) ao menos um agente
// que o GBD 2023 liga ao proprio sitio, e descreve CAT, SIT_TRAB e ocupacao. Imprime e grava so agregados.
// Uso: node agente-concordante.js <pasta com SINAN_CANC_<ano>_BRUTO.csv>
const fs = require('fs'), path = require('path');
const DIR = process.argv[2];
function parseCSV(txt) { txt = txt.replace(/^﻿/, ''); const rows = []; let row = [], f = '', q = false;
  for (let i = 0; i < txt.length; i++) { const c = txt[i];
    if (q) { if (c === '"') { if (txt[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; }
    else if (c === '"') q = true; else if (c === ',') { row.push(f); f = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && txt[i + 1] === '\n') i++; row.push(f); rows.push(row); row = []; f = ''; } else f += c; }
  if (f !== '' || row.length) { row.push(f); rows.push(row); }
  const h = rows.shift().map(x => x.trim()); return { h, d: rows.filter(r => r.length > 1).map(r => Object.fromEntries(h.map((k, i) => [k, (r[i] || '').trim()]))) }; }
const cid = x => { const m = String(x || '').toUpperCase().replace(/[. ]/g, '').match(/^([A-Z])(\d{2})/); return m ? m[1] + m[2] : null; };
const SIT = { C33:'Pulmao',C34:'Pulmao',C45:'Mesotelioma',C32:'Laringe',C56:'Ovario',C91:'Leucemia',C92:'Leucemia',C93:'Leucemia',C94:'Leucemia',C95:'Leucemia',C64:'Rim',C65:'Rim',C11:'Nasofaringe' };
// pares agente-sitio do GBD 2023 que tem campo na ficha (diesel, arsenio, acido sulfurico, formaldeido e tricloroetileno nao tem)
const PAR = { Pulmao:['ASBESTO','SILICA','HIDROCARBO','CROMO','NIQUEL','CADMIO','BERILIO'], Mesotelioma:['ASBESTO'], Laringe:['ASBESTO'], Ovario:['ASBESTO'], Leucemia:['BENZENO'], Nasofaringe:[], Rim:[] };
const sim = v => String(v).replace(/^0+/, '') === '1';
const D = [];
for (let a = 2007; a <= 2023; a++) { const { h, d } = parseCSV(fs.readFileSync(path.join(DIR, `SINAN_CANC_${a}_BRUTO.csv`), 'utf8'));
  const cols = h.slice(0, h.indexOf('ANO_ARQ') >= 0 ? h.indexOf('ANO_ARQ') : h.length); const vistos = new Set();
  for (const r of d) { const k = cols.map(c => r[c]).join('\u0001'); if (vistos.has(k)) continue; vistos.add(k); D.push(r); } }
const M = D.filter(r => SIT[cid(r.DIAG_ESP)]);
console.log('deduplicadas', D.length, '| nos sete sitios', M.length);
const out = [['grupo', 'categoria', 'n']];
const add = (g, c, n) => out.push([g, c, n]);
const tot = {}, conc = {}, algum = {};
for (const r of M) { const s = SIT[cid(r.DIAG_ESP)]; tot[s] = (tot[s] || 0) + 1;
  if (PAR[s].some(f => sim(r[f]))) conc[s] = (conc[s] || 0) + 1;
  const ALL = ['ASBESTO','SILICA','AMINA','BENZENO','ALCATRAO','HIDROCARBO','OLEOS','BERILIO','CADMIO','CROMO','NIQUEL','IONIZANTES','NAO_IONIZA','HORMONIO','NEOPLASICO','OUTRO_EXP'];
  if (ALL.some(f => sim(r[f]))) algum[s] = (algum[s] || 0) + 1; }
for (const s of Object.keys(tot)) { add('sitio_total', s, tot[s]); add('sitio_agente_concordante', s, conc[s] || 0); add('sitio_algum_agente', s, algum[s] || 0); }
add('total', 'pareadas', M.length);
add('total', 'agente_concordante', Object.values(conc).reduce((a, b) => a + b, 0));
const dist = (campo, g) => { const o = {}; for (const r of M) { const v = r[campo] === '' ? 'vazio' : r[campo]; o[v] = (o[v] || 0) + 1; }
  for (const [k, v] of Object.entries(o).sort()) add(g, k, v); };
dist('CAT', 'CAT'); dist('SIT_TRAB', 'SIT_TRAB'); dist('TRAB_DOE', 'TRAB_DOE');
add('ocupacao', 'preenchida', M.filter(r => /\d/.test(r.ID_OCUPA_N)).length);
fs.writeFileSync(path.join(__dirname, '..', 'resultados_oe', 'agente_concordante_cat_sittrab.csv'), '﻿' + out.map(l => l.map(x => `"${x}"`).join(',')).join('\n'));
for (const l of out.slice(1)) console.log(l.join(' | '));
