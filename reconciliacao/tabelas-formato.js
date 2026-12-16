// Gera em markdown a Tabela 1 e a Tabela S4 a partir dos CSV de resultados_oe.
// Regras: uma casa decimal quando a razao ou o limite superior do intervalo chega a 10%, duas nos demais;
// marca com † as razoes apoiadas em 1 a 4 notificacoes.
// Razoes e esperados vem de resultados_oe/precisao_ampliada, saida do analise-oe.js gravada com 4 casas nas razoes e 3 nos esperados
// (mesma semente; os demais valores sao identicos aos de resultados_oe).
// Uso: node tabelas-formato.js <pasta resultados_oe> <saida.md>
const fs = require('fs'), path = require('path');
const [OE, OUT] = process.argv.slice(2);
const parse = t => { const L = t.replace(/^﻿/, '').trim().split(/\r?\n/); const h = L[0].split(',').map(s => s.replace(/"/g, ''));
  return L.slice(1).map(l => { const v = l.match(/("[^"]*"|[^,]+)/g).map(s => s.replace(/"/g, '')); const r = {}; h.forEach((k, i) => r[k] = v[i]); return r; }); };
const ler = n => parse(fs.readFileSync(path.join(OE, 'precisao_ampliada', n), 'utf8'));
const avisos = [];
const N = x => { if (Math.abs(x - Math.trunc(x)) === 0.5) avisos.push('esperado em ,5 ' + x); return Math.round(x).toLocaleString('en-US'); };
const dec = (...v) => Math.max(...v) >= 10 ? 1 : 2;
// razão e limites recalculados do esperado com 3 casas (n fixo), para não arredondar duas vezes um valor de 4 casas terminado em 5
const R = r => { const n = +r.notificados; const o = { n, v: 100 * n / +r.esperado, lo: 100 * n / +r.esperado_ls, hi: 100 * n / +r.esperado_li };
  for (const [a, b] of [[o.v, +r.razao_pct], [o.lo, +r.razao_li], [o.hi, +r.razao_ls]]) if (Math.abs(a - b) > 0.0001) avisos.push(`${r.grupo} ${a} x ${b}`); return o; };
const marca = n => n >= 1 && n <= 4 ? '†' : '';
const fr = ({ n, v, lo, hi }) => { if (n === 0) return '0'; const d = dec(v, hi); return `${v.toFixed(d)} (${lo.toFixed(d)}-${hi.toFixed(d)})${marca(n)}`; };
const fo = r => { const v = +r.razao_obitosPAF_pct, lo = +r.razao_obitosPAF_li, hi = +r.razao_obitosPAF_ls; const d = dec(v, hi);
  if (d === 1) for (const x of [v, lo, hi]) if (Math.abs(x * 10 - Math.round(x * 10)) > 0.4999 && Math.abs(x * 10 - Math.round(x * 10)) < 0.5001) avisos.push(`arredondamento duplo possivel ${r.grupo} ${x}`);
  return `${v.toFixed(d)} (${lo.toFixed(d)}-${hi.toFixed(d)})${marca(+r.notificados)}`; };
const fe = r => `${N(+r.esperado)} (${N(+r.esperado_li)}-${N(+r.esperado_ls)})`;
const linha = (rot, r) => `| ${rot} | ${N(+r.notificados)} | ${fe(r)} | ${fr(R(r))} | ${fo(r)} |`;
const g = (arq, k) => { const r = ler(arq).find(x => x.grupo === k); if (!r) throw new Error(arq + ' ' + k); return r; };

let t1 = ['**Table 1.** Notified and expected occupational cancer cases and notified-to-expected ratio, Brazil, 2007-2023', '',
  '| | Notified (n) | Expected (95% UI) | O/E, % (95% UI) | O/E, % with PAF for deaths (95% UI) |', '|---|---|---|---|---|'];
t1.push(linha('**Total**', ler('oe_br_total.csv')[0]));
t1.push('| **Period** | | | | |'); for (const p of ['2007-2012', '2013-2018', '2019-2023']) t1.push(linha(p, g('oe_br_periodo.csv', p)));
t1.push('| **Sex** | | | | |'); t1.push(linha('Men', g('oe_br_sexo.csv', 'Masculino'))); t1.push(linha('Women', g('oe_br_sexo.csv', 'Feminino')));
t1.push('| **Site (ICD-10)** | | | | |');
for (const [rot, k] of [['Lung (C33-C34)', 'Pulmão'], ['Mesothelioma (C45)', 'Mesotelioma'], ['Larynx (C32)', 'Laringe'], ['Ovary (C56)', 'Ovário'], ['Leukemia (C91-C95)', 'Leucemia'], ['Kidney (C64-C65)', 'Rim'], ['Nasopharynx (C11)', 'Nasofaringe']]) t1.push(linha(rot, g('oe_br_sitio.csv', k)));
t1.push('| **Four sites linked to asbestos** | | | | |'); t1.push(linha('Total', ler('oe_br4_total.csv')[0]));
for (const p of ['2007-2012', '2013-2018', '2019-2023']) t1.push(linha(p, g('oe_br4_periodo.csv', p)));
t1.push(linha('Men', g('oe_br4_sexo.csv', 'Masculino'))); t1.push(linha('Women', g('oe_br4_sexo.csv', 'Feminino')));
t1.push('', '*Note.* Expected cases are incident cases attributable to occupational carcinogens, obtained as the GBD 2023 population attributable fraction (PAF) for years lived with disability multiplied by GBD 2023 incidence. O/E, notified-to-expected ratio. UI, uncertainty interval from 2,000 Monte Carlo draws. The last column uses the PAF for deaths in place of the PAF for YLDs. The four sites linked to asbestos are lung, mesothelioma, larynx and ovary. Ratios are given with one decimal place when the ratio or the upper limit of its interval is 10% or more.');

const NOME = { AC: 'Acre', AL: 'Alagoas', AP: 'Amapá', AM: 'Amazonas', BA: 'Bahia', CE: 'Ceará', DF: 'Distrito Federal', ES: 'Espírito Santo', GO: 'Goiás', MA: 'Maranhão', MT: 'Mato Grosso', MS: 'Mato Grosso do Sul', MG: 'Minas Gerais', PA: 'Pará', PB: 'Paraíba', PR: 'Paraná', PE: 'Pernambuco', PI: 'Piauí', RJ: 'Rio de Janeiro', RN: 'Rio Grande do Norte', RS: 'Rio Grande do Sul', RO: 'Rondônia', RR: 'Roraima', SC: 'Santa Catarina', SP: 'São Paulo', SE: 'Sergipe', TO: 'Tocantins' };
const notif = Object.fromEntries(parse(fs.readFileSync(path.join(OE, 'record_uf_residencia_notificacao.csv'), 'utf8')).map(r => [r.uf, +r.notificacao]));
const so = r => { const { n, v, hi } = R(r); if (n === 0) return "0 (0)"; const d = dec(v, hi); return `${v.toFixed(d)} (${n})${marca(n)}`; };
let s4 = ['**Table S4.** Notified and expected occupational cancer cases and notified-to-expected ratio by federative unit of residence, 2007-2023', '',
  '| Federative unit | Notified (n) | Notified by notifying unit (n) | Expected (95% UI) | O/E, % (95% UI) | O/E, % 2007-2018 (n) | O/E, % 2019-2023 (n) | O/E, % four sites (n) |', '|---|---|---|---|---|---|---|---|'];
let soma = 0;
for (const uf of Object.keys(NOME).sort((a, b) => NOME[a].localeCompare(NOME[b], 'pt'))) {
  const t = g('oe_uf_total.csv', uf); soma += +t.esperado;
  s4.push(`| ${NOME[uf]} | ${t.notificados} | ${notif[uf]} | ${fe(t)} | ${fr(R(t))} | ${so(g('oe_uf_periodo.csv', uf + '|2007-2018'))} | ${so(g('oe_uf_periodo.csv', uf + '|2019-2023'))} | ${so(g('oe_uf4_total.csv', uf))} |`);
}
s4.push('', `*Note.* Expected cases from GBD 2023 subnational estimates and notified cases from SINAN, by federative unit of residence, except the third column, which counts the matched notifications by federative unit of the notifying unit. In the last three columns, the number of notifications is given in parentheses. The last column restricts notified and expected cases to lung, mesothelioma, larynx and ovary. Ratios are given with one decimal place when the ratio or the upper limit of its interval is 10% or more, and † marks ratios based on 1 to 4 notifications. The sum of the 27 federative units (${N(soma)} expected cases) differs from the national estimate by ${(100 * Math.abs(soma - +ler('oe_br_total.csv')[0].esperado) / +ler('oe_br_total.csv')[0].esperado).toFixed(2)}%.`);
fs.writeFileSync(OUT, t1.join('\n') + '\n\n@@S4\n' + s4.join('\n') + '\n');
console.log(avisos.length ? avisos.join('\n') : 'sem avisos');
