// Mede duplicidade por chave no SINAN CANC 2007-2023 e descreve aglomerados. Imprime so agregados.
// Uso: node dedup-chave.js <pasta com SINAN_CANC_<ano>_BRUTO.csv>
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
const uf = x => UF[String(x || '').replace(/\D/g, '').slice(0, 2)] || 'IGN';
const cid = x => { const m = String(x || '').toUpperCase().replace(/[. ]/g, '').match(/^([A-Z])(\d{2})/); return m ? m[1] + m[2] : null; };
const SIT = { C33:'Pulmao',C34:'Pulmao',C45:'Mesotelioma',C32:'Laringe',C56:'Ovario',C91:'Leucemia',C92:'Leucemia',C93:'Leucemia',C94:'Leucemia',C95:'Leucemia',C64:'Rim',C65:'Rim',C11:'Nasofaringe' };
const per = a => a <= 2012 ? '2007-2012' : a <= 2018 ? '2013-2018' : '2019-2023';
const cnt = (arr, f) => { const o = {}; for (const r of arr) { const k = f(r); o[k] = (o[k] || 0) + 1; } return o; };
const top = (o, n = 6, tot) => Object.entries(o).sort((a, b) => b[1] - a[1]).slice(0, n).map(([k, v]) => `${k} ${v}${tot ? ' (' + (100 * v / tot).toFixed(0) + '%)' : ''}`).join(', ');
// leitura e deduplicacao por identidade total (regra do artigo)
let bruto = 0; const vistos = new Set(), D = [];
for (let a = 2007; a <= 2023; a++) for (const r of parseCSV(fs.readFileSync(path.join(DIR, `SINAN_CANC_${a}_BRUTO.csv`), 'utf8'))) {
  bruto++; const k = JSON.stringify(r); if (vistos.has(k)) continue; vistos.add(k); r._ano = a; D.push(r); }
console.log('bruto', bruto, '| sem duplicata identica', D.length);
const M = D.filter(r => SIT[cid(r.DIAG_ESP)]);
console.log('nos sete sitios', M.length);
// chaves
const CH = {
  A_mesma_ficha: r => [r.CS_SEXO, r.ANO_NASC, r.ID_MN_RESI, r.DIAG_ESP, r.DT_DIAG, r.ID_UNIDADE].join('|'),
  B_mesma_pessoa_e_cancer: r => [r.CS_SEXO, r.ANO_NASC, r.ID_MN_RESI, cid(r.DIAG_ESP), r.DT_DIAG].join('|'),
  C_ampla_sem_data_diag: r => [r.CS_SEXO, r.ANO_NASC, r.ID_MN_RESI, cid(r.DIAG_ESP)].join('|'),
};
const vazioChave = r => !r.ANO_NASC || !r.ID_MN_RESI || !r.CS_SEXO;
console.log('registros nos sete sitios com nascimento, sexo ou municipio vazio:', M.filter(vazioChave).length, '| DT_DIAG vazia:', M.filter(r => !r.DT_DIAG).length);
const res = {};
for (const [nome, f] of Object.entries(CH)) {
  for (const [rot, base] of [['todas', D], ['sete', M]]) {
    const g = {}; for (const r of base) { if (vazioChave(r)) continue; (g[f(r)] = g[f(r)] || []).push(r); }
    const rep = Object.values(g).filter(x => x.length > 1);
    const excesso = rep.reduce((s, x) => s + x.length - 1, 0);
    console.log(`${nome} [${rot}]: grupos repetidos ${rep.length}, registros excedentes ${excesso}` + (rot === 'sete' ? ` | excedentes por periodo ${JSON.stringify(cnt(rep.flatMap(x => x.slice(1)), r => per(r._ano)))} | por UF ${top(cnt(rep.flatMap(x => x.slice(1)), r => uf(r.SG_UF)), 6)} | por sitio ${top(cnt(rep.flatMap(x => x.slice(1)), r => SIT[cid(r.DIAG_ESP)]), 7)} | mesmo ano de arquivo ${rep.filter(x => new Set(x.map(r => r._ano)).size === 1).length} grupos` : ''));
    if (rot === 'sete') res[nome] = rep;
  }
}
// O que difere dentro dos grupos da chave B nos sete sitios
const difere = {}; for (const x of res.B_mesma_pessoa_e_cancer) { for (const k of Object.keys(x[0])) if (k[0] !== '_' && new Set(x.map(r => r[k])).size > 1) difere[k] = (difere[k] || 0) + 1; }
console.log('campos que diferem dentro dos grupos B:', top(difere, 12));
// Aglomerado 1: RN pulmao 2019-2023
const rn = M.filter(r => uf(r.SG_UF) === 'RN' && SIT[cid(r.DIAG_ESP)] === 'Pulmao' && r._ano >= 2019);
const ano = x => (String(x || '').match(/^(\d{4})/) || [])[1] || 'vazio';
const mes = x => String(x || '').slice(0, 6) || 'vazio';
console.log('\n=== RN pulmao 2019-2023:', rn.length);
console.log('por ano de arquivo', JSON.stringify(cnt(rn, r => r._ano)));
console.log('unidades notificadoras distintas', new Set(rn.map(r => r.ID_UNIDADE)).size, '| maior unidade', Math.max(...Object.values(cnt(rn, r => r.ID_UNIDADE))));
console.log('municipios de notificacao distintos', new Set(rn.map(r => r.ID_MUNICIP)).size, '| de residencia', new Set(rn.map(r => r.ID_MN_RESI)).size);
console.log('mes de notificacao (top)', top(cnt(rn, r => mes(r.DT_NOTIFIC)), 6, rn.length));
console.log('mes de digitacao (top)', top(cnt(rn, r => mes(r.DT_DIGITA)), 6, rn.length));
console.log('ano de diagnostico', JSON.stringify(cnt(rn, r => ano(r.DT_DIAG))));
console.log('sexo', JSON.stringify(cnt(rn, r => r.CS_SEXO)), '| evolucao', JSON.stringify(cnt(rn, r => r.EVOLUCAO)));
console.log('ocupacao CBO (top)', top(cnt(rn, r => r.ID_OCUPA_N || 'vazio'), 6, rn.length));
for (const c of ['ASBESTO', 'SILICA', 'HIDROCARBO', 'BENZENO', 'NAO_IONIZA', 'OUTRO_EXP', 'FUMA']) console.log(' ', c, JSON.stringify(cnt(rn, r => r[c] || 'vazio')));
// Aglomerado 2: leucemia 2022
const lk = M.filter(r => SIT[cid(r.DIAG_ESP)] === 'Leucemia');
console.log('\n=== Leucemia por ano de arquivo', JSON.stringify(cnt(lk, r => r._ano)));
const l22 = lk.filter(r => r._ano === 2022);
console.log('2022:', l22.length, '| UF residencia', top(cnt(l22, r => uf(r.SG_UF)), 6, l22.length), '| UF notificacao', top(cnt(l22, r => uf(r.SG_UF_NOT)), 4, l22.length));
console.log('unidades distintas', new Set(l22.map(r => r.ID_UNIDADE)).size, '| maior unidade', Math.max(...Object.values(cnt(l22, r => r.ID_UNIDADE))));
console.log('CID', top(cnt(l22, r => r.DIAG_ESP.slice(0, 4)), 8, l22.length));
console.log('mes de digitacao (top)', top(cnt(l22, r => mes(r.DT_DIGITA)), 6, l22.length));
console.log('ano de diagnostico', JSON.stringify(cnt(l22, r => ano(r.DT_DIAG))));
console.log('idade', JSON.stringify(cnt(l22, r => { const n = +String(r.NU_IDADE_N).replace(/\D/g, ''); const i = n >= 4000 ? n - 4000 : null; return i == null ? 'ign' : i < 18 ? '<18' : i < 40 ? '18-39' : i < 60 ? '40-59' : '60+'; })));
console.log('ocupacao CBO (top)', top(cnt(l22, r => r.ID_OCUPA_N || 'vazio'), 6, l22.length));
for (const c of ['BENZENO', 'IONIZANTES', 'HIDROCARBO', 'OUTRO_EXP', 'NEOPLASICO']) console.log(' ', c, JSON.stringify(cnt(l22, r => r[c] || 'vazio')));
console.log('leucemia 2022 que caem em grupos B repetidos:', l22.filter(r => res.B_mesma_pessoa_e_cancer.some(x => x.includes(r))).length);
console.log('\n=== extras');
console.log('RN: ano de diagnostico igual ao ano do arquivo', rn.filter(r => ano(r.DT_DIAG) === String(r._ano)).length, 'de', rn.length);
console.log('Leucemia 2022 digitada de ago a dez/2022', l22.filter(r => mes(r.DT_DIGITA) >= '202208' && mes(r.DT_DIGITA) <= '202212').length, '| diagnostico antes de 2022', l22.filter(r => ano(r.DT_DIAG) < '2022').length, '| MG com diagnostico antes de 2022', l22.filter(r => uf(r.SG_UF) === 'MG' && ano(r.DT_DIAG) < '2022').length, '| C92', l22.filter(r => cid(r.DIAG_ESP) === 'C92').length);
const C = res.C_ampla_sem_data_diag; const AM = new Set(['Pulmao','Mesotelioma','Laringe','Ovario']);
const exC = C.flatMap(x => x.slice(1)), exB = res.B_mesma_pessoa_e_cancer.flatMap(x => x.slice(1));
console.log('excedentes C nos 4 sitios', exC.filter(r => AM.has(SIT[cid(r.DIAG_ESP)])).length, '| B nos 4 sitios', exB.filter(r => AM.has(SIT[cid(r.DIAG_ESP)])).length);
console.log('grupos C com DT_DIAG diferentes', C.filter(x => new Set(x.map(r => r.DT_DIAG)).size > 1).length, 'de', C.length, '| com unidades diferentes', C.filter(x => new Set(x.map(r => r.ID_UNIDADE)).size > 1).length);
// Saida agregada para o repositorio: cada numero citado no manuscrito e na Tabela S5.
// As tres linhas de intervalo notificacao-diagnostico seguem a mesma regra de ano-diagnostico.js (sexo conhecido, ano de DT_DIAG).
// Uso: node dedup-chave.js <pasta BRUTO> <pasta resultados_oe>
if (process.argv[3]) {
  const OUTD = process.argv[3]; const L = [];
  const put = (bloco, ind, v) => L.push([bloco, ind, v]);
  const exB7 = res.B_mesma_pessoa_e_cancer.reduce((s, x) => s + x.length - 1, 0);
  put('duplicidade', 'sete sitios, registros', M.length);
  put('duplicidade', 'sete sitios com sexo, ano de nascimento ou municipio de residencia vazio', M.filter(vazioChave).length);
  put('duplicidade', 'chave estrita (sexo, ano de nascimento, municipio de residencia, CID de 3 caracteres, data de diagnostico): grupos repetidos', res.B_mesma_pessoa_e_cancer.length);
  put('duplicidade', 'chave estrita: registros excedentes', exB7);
  put('duplicidade', 'chave ampla (sem data de diagnostico): grupos repetidos', C.length);
  put('duplicidade', 'chave ampla: registros excedentes', exC.length);
  for (const [p, n] of Object.entries(cnt(exC, r => per(r._ano)))) put('duplicidade', 'chave ampla: excedentes em ' + p, n);
  put('duplicidade', 'chave ampla: excedentes nos quatro sitios ligados ao amianto', exC.filter(r => AM.has(SIT[cid(r.DIAG_ESP)])).length);
  put('duplicidade', 'chave ampla: grupos com datas de diagnostico diferentes', C.filter(x => new Set(x.map(r => r.DT_DIAG)).size > 1).length);
  put('RN pulmao 2019-2023', 'notificacoes de residentes', rn.length);
  for (const [a, n] of Object.entries(cnt(rn, r => r._ano))) put('RN pulmao 2019-2023', 'notificacoes no ano ' + a, n);
  put('RN pulmao 2019-2023', 'unidades notificadoras distintas', new Set(rn.map(r => r.ID_UNIDADE)).size);
  put('RN pulmao 2019-2023', 'notificacoes da unidade mais frequente', Math.max(...Object.values(cnt(rn, r => r.ID_UNIDADE))));
  put('RN pulmao 2019-2023', 'municipios de residencia distintos', new Set(rn.map(r => r.ID_MN_RESI)).size);
  put('RN pulmao 2019-2023', 'ano de diagnostico igual ao ano de notificacao', rn.filter(r => ano(r.DT_DIAG) === String(r._ano)).length);
  put('RN pulmao 2019-2023', 'outras exposicoes (OUTRO_EXP) marcada sim', rn.filter(r => r.OUTRO_EXP === '1').length);
  for (const [k, n] of Object.entries(cnt(rn, r => r.ID_OCUPA_N || 'vazio')).sort((a, b) => b[1] - a[1]).slice(0, 5)) put('RN pulmao 2019-2023', 'ocupacao CBO ' + k, n);
  put('Leucemia 2022', 'notificacoes', l22.length);
  for (const [k, n] of Object.entries(cnt(l22, r => uf(r.SG_UF))).sort((a, b) => b[1] - a[1])) put('Leucemia 2022', 'residentes em ' + k, n);
  put('Leucemia 2022', 'digitadas de agosto a dezembro de 2022', l22.filter(r => mes(r.DT_DIGITA) >= '202208' && mes(r.DT_DIGITA) <= '202212').length);
  put('Leucemia 2022', 'diagnostico antes de 2022', l22.filter(r => ano(r.DT_DIAG) < '2022').length);
  for (const [a, n] of Object.entries(cnt(l22, r => ano(r.DT_DIAG))).sort()) put('Leucemia 2022', 'ano de diagnostico ' + a, n);
  const anoD = r => { const m = String(r.DT_DIAG || '').match(/^(\d{4})/); return m ? +m[1] : null; };
  for (const p of ['2007-2012', '2013-2018', '2019-2023']) { const lag = M.filter(r => ['M', 'F'].includes(r.CS_SEXO) && anoD(r) && per(r._ano) === p).map(r => r._ano - anoD(r));
    put('intervalo notificacao-diagnostico', p + ': diagnostico dois ou mais anos antes da notificacao', `${lag.filter(x => x >= 2).length} de ${lag.length}`); }
  const q = s => /[",]/.test(String(s)) ? '"' + String(s).replace(/"/g, '""') + '"' : s;
  fs.writeFileSync(path.join(OUTD, 'aglomerados_e_duplicidade.csv'), '﻿bloco,indicador,valor\n' + L.map(r => r.map(q).join(',')).join('\n') + '\n');
  console.log('gravado aglomerados_e_duplicidade.csv,', L.length, 'linhas');
}
