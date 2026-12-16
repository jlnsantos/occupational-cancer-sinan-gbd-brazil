// populacao-uf.js
// Notificações por milhão de habitantes por ano em cada UF (2007-2023, população estimada pelo IBGE para 2015,
// SIDRA tabela 6579, variável 9324), fração efetiva do GBD (esperado ÷ incidência) e correlação de Spearman
// entre a razão O/E e as notificações por milhão nas 27 UF.
// Uso: node populacao-uf.js <pasta resultados_oe>
const fs = require('fs'), path = require('path');
const R = process.argv[2];
if (!R) { console.error('uso: node populacao-uf.js <resultados_oe>'); process.exit(1); }
const SIGLA = { 11:'RO',12:'AC',13:'AM',14:'RR',15:'PA',16:'AP',17:'TO',21:'MA',22:'PI',23:'CE',24:'RN',25:'PB',26:'PE',27:'AL',28:'SE',29:'BA',31:'MG',32:'ES',33:'RJ',35:'SP',41:'PR',42:'SC',43:'RS',50:'MS',51:'MT',52:'GO',53:'DF' };
const pop = {};
for (const r of JSON.parse(fs.readFileSync(path.join(R, 'ibge_populacao_uf_2015_sidra6579.json'), 'utf8')).slice(1)) pop[SIGLA[r.D1C]] = +r.V;
const L = fs.readFileSync(path.join(R, 'oe_uf_total.csv'), 'utf8').replace(/^﻿/, '').trim().split(/\r?\n/);
const cab = L[0].split(',');
const uf = L.slice(1).map(l => { const v = l.split(','); const o = {}; cab.forEach((k, i) => o[k] = v[i].replace(/"/g, '')); return o; })
  .filter(r => SIGLA && Object.values(SIGLA).includes(r.grupo));
if (uf.length !== 27) throw new Error('esperava 27 UF, achou ' + uf.length);
const ANOS = 17;
for (const r of uf) {
  r.pop = pop[r.grupo]; r.n = +r.notificados;
  r.por_milhao = r.n / (r.pop * ANOS) * 1e6;
  r.oe = r.n / +r.esperado * 100;
  r.fracao_efetiva = +r.esperado / +r.incidencia_gbd * 100;
}
const postos = xs => { const o = xs.map((v, i) => [v, i]).sort((a, b) => a[0] - b[0]); const p = Array(xs.length);
  for (let i = 0; i < o.length;) { let j = i; while (j + 1 < o.length && o[j + 1][0] === o[i][0]) j++; for (let k = i; k <= j; k++) p[o[k][1]] = (i + j) / 2 + 1; i = j + 1; } return p; };
const pearson = (a, b) => { const n = a.length, ma = a.reduce((s, v) => s + v) / n, mb = b.reduce((s, v) => s + v) / n;
  let sab = 0, saa = 0, sbb = 0; for (let i = 0; i < n; i++) { sab += (a[i] - ma) * (b[i] - mb); saa += (a[i] - ma) ** 2; sbb += (b[i] - mb) ** 2; } return sab / Math.sqrt(saa * sbb); };
const rho = pearson(postos(uf.map(r => r.oe)), postos(uf.map(r => r.por_milhao)));
const totN = uf.reduce((s, r) => s + r.n, 0), totPop = uf.reduce((s, r) => s + r.pop, 0);
const f = uf.map(r => r.fracao_efetiva);
const linhas = ['"uf",notificados,populacao_2015,notificados_por_milhao_ano,razao_oe_pct,fracao_efetiva_pct',
  ...uf.sort((a, b) => b.por_milhao - a.por_milhao).map(r => `"${r.grupo}",${r.n},${r.pop},${r.por_milhao.toFixed(2)},${r.oe.toFixed(2)},${r.fracao_efetiva.toFixed(2)}`),
  `"BR (soma das UF)",${totN},${totPop},${(totN / (totPop * ANOS) * 1e6).toFixed(2)},,`,
  '', `"spearman_oe_por_milhao",${rho.toFixed(3)}`,
  `"fracao_efetiva_min_max",${Math.min(...f).toFixed(2)},${Math.max(...f).toFixed(2)}`];
fs.writeFileSync(path.join(R, 'uf_populacao_spearman.csv'), '﻿' + linhas.join('\n') + '\n');
console.log(linhas.join('\n'));
