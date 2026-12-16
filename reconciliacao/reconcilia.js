// Testa definicoes alternativas contra Barbosa e Maia (RBSO 2026). Imprime so agregados.
const fs = require('fs'), path = require('path');
const DIR = process.argv[2];
function parseCSV(txt) { txt = txt.replace(/^﻿/, ''); const rows = []; let row = [], f = '', q = false;
  for (let i = 0; i < txt.length; i++) { const c = txt[i];
    if (q) { if (c === '"') { if (txt[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; }
    else if (c === '"') q = true; else if (c === ',') { row.push(f); f = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && txt[i + 1] === '\n') i++; row.push(f); rows.push(row); row = []; f = ''; } else f += c; }
  if (f !== '' || row.length) { row.push(f); rows.push(row); }
  const h = rows.shift().map(x => x.trim()); return rows.filter(r => r.length > 1).map(r => Object.fromEntries(h.map((k, i) => [k, (r[i] || '').trim()]))); }
const UF = { '11':'RO','12':'AC','13':'AM','14':'RR','15':'PA','16':'AP','17':'TO','21':'MA','22':'PI','23':'CE','24':'RN','25':'PB','26':'PE','27':'AL','28':'SE','29':'BA','31':'MG','32':'ES','33':'RJ','35':'SP','41':'PR','42':'SC','43':'RS','50':'MS','51':'MT','52':'GO','53':'DF' };
const uf = x => { const d = String(x || '').replace(/\D/g, ''); return UF[d.slice(0, 2)] || (x ? 'X:' + x : 'VAZIO'); };
const cid = x => { const m = String(x || '').toUpperCase().replace(/[. ]/g, '').match(/^([A-Z])(\d{2})/); return m ? m[1] + m[2] : null; };
const ano = x => { const m = String(x || '').match(/^(\d{4})/) || String(x || '').match(/(\d{4})$/); return m ? +m[1] : null; };
const all = [];
for (let a = 2007; a <= 2023; a++) for (const r of parseCSV(fs.readFileSync(path.join(DIR, `SINAN_CANC_${a}_BRUTO.csv`), 'utf8'))) { r._arq = a; all.push(r); }
console.log('registros brutos', all.length, '| exemplo formato DT_NOTIFIC', [...new Set(all.slice(0, 3).map(r => r.DT_NOTIFIC.replace(/\d/g, '9')))]);
const sel = r => { const c = cid(r.DIAG_ESP); return c && ((c >= 'C00' && c <= 'C97') || c === 'D46'); };
const cnt = (arr, f) => { const o = {}; for (const r of arr) { const k = f(r); o[k] = (o[k] || 0) + 1; } return o; };
const S = all.filter(sel);
console.log('C00-C97 + D46, arquivo 2007-2023:', S.length, '| so D46:', S.filter(r => cid(r.DIAG_ESP) === 'D46').length);
// duplicidade por chave
const chave = r => [r.NU_ANO, r.ID_MUNICIP, r.DT_NOTIFIC, r.ID_AGRAVO, r.ANO_NASC, r.CS_SEXO, r.DIAG_ESP].join('|');
console.log('unicos por chave (NU_ANO, mun notif, data, agravo, nascimento, sexo, CID):', new Set(S.map(chave)).size);
const chave2 = r => [r.ANO_NASC, r.CS_SEXO, r.ID_MN_RESI, cid(r.DIAG_ESP)].join('|');
console.log('unicos por pessoa aprox (nascimento, sexo, mun resid, CID3):', new Set(S.map(chave2)).size);
console.log('por ano do arquivo:', JSON.stringify(cnt(S, r => r._arq)));
console.log('por NU_ANO:', JSON.stringify(cnt(S, r => r.NU_ANO)));
console.log('por ano de DT_DIAG:', JSON.stringify(cnt(S, r => ano(r.DT_DIAG))));
console.log('sexo:', JSON.stringify(cnt(S, r => r.CS_SEXO)));
const pct = o => Object.entries(o).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([k, v]) => k + ' ' + v + ' (' + (100 * v / S.length).toFixed(1) + '%)').join(', ');
console.log('UF de notificacao:', pct(cnt(S, r => uf(r.SG_UF_NOT))));
console.log('UF de residencia :', pct(cnt(S, r => uf(r.SG_UF))));
const zeroN = ['AP', 'RR', 'PI'].map(u => u + ' notif=' + S.filter(r => uf(r.SG_UF_NOT) === u).length + ' resid=' + S.filter(r => uf(r.SG_UF) === u).length);
console.log('AP RR PI:', zeroN.join(' | '));
console.log('C34:', S.filter(r => cid(r.DIAG_ESP) === 'C34').length);
console.log('campos que podem filtrar:', ['TP_NOT', 'ID_AGRAVO', 'TRAB_DOE', 'EVOLUCAO', 'ID_PAIS'].map(c => c + '=' + JSON.stringify(cnt(S, r => r[c]))).join('\n  '));
console.log('\n=== Espirito Santo (UF de notificacao) ===');
const ES = S.filter(r => uf(r.SG_UF_NOT) === 'ES'), NES = S.filter(r => uf(r.SG_UF_NOT) !== 'ES');
console.log('ES por ano do arquivo:', JSON.stringify(cnt(ES, r => r._arq)));
console.log('ES por CID3 (top):', Object.entries(cnt(ES, r => cid(r.DIAG_ESP))).sort((a, b) => b[1] - a[1]).slice(0, 6).map(x => x.join(' ')).join(', '));
console.log('ES por ano de digitacao:', JSON.stringify(cnt(ES, r => ano(r.DT_DIGITA))));
console.log('Sem ES total', NES.length, '| sexo', JSON.stringify(cnt(NES, r => r.CS_SEXO)), '| C34', NES.filter(r => cid(r.DIAG_ESP) === 'C34').length);
const fx = r => { const n = +String(r.NU_IDADE_N).replace(/\D/g, ''); return n >= 4000 ? n - 4000 : null; };
console.log('Sem ES 70+:', (100 * NES.filter(r => fx(r) >= 70).length / NES.length).toFixed(1) + '%', '| com ES 70+:', (100 * S.filter(r => fx(r) >= 70).length / S.length).toFixed(1) + '%');
console.log('Sem ES por ano:', JSON.stringify(cnt(NES, r => r._arq)));
const p = o => Object.entries(o).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([k, v]) => k + ' ' + (100 * v / NES.length).toFixed(1) + '%').join(', ');
console.log('Sem ES, UF notif:', p(cnt(NES, r => uf(r.SG_UF_NOT))));
console.log('Sem ES, mulheres por UF notif:', (() => { const W = NES.filter(r => r.CS_SEXO === 'F'); const o = cnt(W, r => uf(r.SG_UF_NOT)); return ['PR', 'MG'].map(u => u + ' ' + (100 * o[u] / W.length).toFixed(1) + '%').join(', '); })());
console.log('ES na base de 7.151 por UF de residencia, todos os CID:', all.filter(r => uf(r.SG_UF) === 'ES').length);
console.log('\n=== C44 na base deduplicada, por UF de residencia ===');
const seen = new Set(); const D = all.filter(r => { const k = JSON.stringify(r, (k2, v) => k2 === '_arq' ? undefined : v); if (seen.has(k)) return false; seen.add(k); return true; });
const C44 = D.filter(r => cid(r.DIAG_ESP) === 'C44');
const esC = C44.filter(r => uf(r.SG_UF) === 'ES');
console.log('base dedup', D.length, '| C44', C44.length, '| C44 residentes ES', esC.length, (100 * esC.length / C44.length).toFixed(1) + '%', '| anos', JSON.stringify(cnt(esC, r => r._arq)));
console.log('ES residencia, todos os registros:', D.filter(r => uf(r.SG_UF) === 'ES').length, '| por ano', JSON.stringify(cnt(D.filter(r => uf(r.SG_UF) === 'ES'), r => r._arq)), '| sem CID', D.filter(r => uf(r.SG_UF) === 'ES' && !cid(r.DIAG_ESP)).length);
const C44r = C44.filter(r => r._arq >= 2019); console.log('C44 2019-2023', C44r.length, '| ES', C44r.filter(r => uf(r.SG_UF) === 'ES').length);
console.log('ES residencia nos 7 sitios:', D.filter(r => uf(r.SG_UF) === 'ES' && ['C33','C34','C45','C32','C56','C91','C92','C93','C94','C95','C64','C65','C11'].includes(cid(r.DIAG_ESP))).length);
