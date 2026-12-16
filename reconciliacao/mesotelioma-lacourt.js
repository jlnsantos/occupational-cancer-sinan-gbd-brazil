// Sensibilidade: fração do mesotelioma trocada pela de Lacourt et al. 2014 (amianto ocupacional, França):
// 83,1% em homens e 41,7% em mulheres, aplicada à incidência GBD do mesotelioma. Demais localizações iguais.
// Intervalos: os do esperado principal, escalados pela razão entre o esperado alternativo e o principal do grupo (aproximação).
// Uso: node mesotelioma-lacourt.js <pasta resultados_oe>
const fs = require('fs'), path = require('path'); const OE = process.argv[2];
const sp = l => { const o = []; let c = '', q = false; for (const ch of l) { if (ch === '"') q = !q; else if (ch === ',' && !q) { o.push(c); c = ''; } else c += ch; } o.push(c); return o; };
const ler = n => fs.readFileSync(path.join(OE, `oe_${n}.csv`), 'utf8').replace(/^﻿/, '').trim().split('\n').slice(1).map(sp);
const ALT = { Masculino: 0.831, Feminino: 0.417 };
const ss = Object.fromEntries(ler('br_sexo_sitio').map(r => [r[0], r]));
const delta = {}; // perda de esperado por sexo
for (const sx of ['Masculino', 'Feminino']) { const r = ss[`${sx}|Mesotelioma`]; delta[sx] = +r[3] - ALT[sx] * +r[2]; console.log(sx, 'fração GBD efetiva', (+r[3] / +r[2]).toFixed(3), '→', ALT[sx]); }
const out = [['grupo', 'notificados', 'esperado_principal', 'esperado_alternativo', 'razao_pct_principal', 'razao_pct_alternativa', 'razao_li', 'razao_ls']];
const linha = (g, r, eAlt) => { const n = +r[1], e = +r[3], f = eAlt / e; const l = [g, n, e.toFixed(1), eAlt.toFixed(1), (100 * n / e).toFixed(2), (100 * n / eAlt).toFixed(2), (100 * n / (+r[5] * f)).toFixed(2), (100 * n / (+r[4] * f)).toFixed(2)]; out.push(l); console.log(l.join(' | ')); };
for (const sx of ['Masculino', 'Feminino']) { const r = ss[`${sx}|Mesotelioma`]; linha(`${sx}|Mesotelioma`, r, ALT[sx] * +r[2]); }
const mt = ler('br_sitio').find(r => r[0] === 'Mesotelioma'); linha('Mesotelioma', mt, +mt[3] - delta.Masculino - delta.Feminino);
for (const r of ler('br_sexo')) linha(r[0], r, +r[3] - delta[r[0]]);
for (const r of ler('br4_sexo')) linha('4 sitios|' + r[0], r, +r[3] - delta[r[0]]);
const t = ler('br_total')[0]; linha('Total 7 sitios', t, +t[3] - delta.Masculino - delta.Feminino);
const t4 = ler('br4_total')[0]; linha('Total 4 sitios', t4, +t4[3] - delta.Masculino - delta.Feminino);
// ordem das razões por sexo e sítio com a troca
const lista = Object.values(ss).map(r => { const [sx, sit] = r[0].split('|'); const e = sit === 'Mesotelioma' ? ALT[sx] * +r[2] : +r[3]; return [r[0], 100 * +r[1] / e]; }).sort((a, b) => a[1] - b[1]);
console.log('\nmenores razões por sexo e sítio:', lista.slice(0, 4).map(([g, v]) => `${g} ${v.toFixed(2)}`).join('; '));
fs.writeFileSync(path.join(OE, 'oe_mesotelioma_lacourt.csv'), '﻿' + out.map(l => l.map((v, i) => i === 0 ? `"${v}"` : v).join(',')).join('\n'));
