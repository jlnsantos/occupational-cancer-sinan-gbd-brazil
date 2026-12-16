// sensibilidade-sim.js  Razão notificado/esperado do mesotelioma com óbitos do SIM no lugar da incidência do GBD.
// Esperado pelo SIM = óbitos do SIM no sexo × fração do GBD no sexo (esperado do GBD / incidência do GBD, 2007-2023).
// Duas bases: só C45, e C45 somado a C38.4 (neoplasia maligna da pleura), como em Algranti et al. (2015).
// Na base C45+C38.4, o numerador inclui as 4 notificações com o código C38 sem quarto caractere (2 em homens e 2 em mulheres,
// contadas por c384-notificacoes.js); nenhuma notificação traz C38.4.
// Uso: node sensibilidade-sim.js <pasta resultados_oe>
const fs = require('fs'), path = require('path');
const R = process.argv[2];
const ler = f => fs.readFileSync(path.join(R, f), 'utf8').replace(/^﻿/, '').trim().split(/\r?\n/).map(l => (l.match(/("[^"]*"|[^,]+)/g) || []).map(s => s.replace(/"/g, '')));
const ss = ler('precisao_ampliada/oe_br_sexo_sitio.csv');
const linha = g => { const x = ss.find(l => l[0] === g); return { n: +x[1], inc: +x[2], esp: +x[3] }; };
const H = linha('Masculino|Mesotelioma'), M = linha('Feminino|Mesotelioma');
const paf = { m: H.esp / H.inc, f: M.esp / M.inc };
const sim = ler('sim_c45_c384_obitos_2007_2023.csv').slice(1);
const soma = (sexo, col) => sim.filter(l => l[1] === sexo).reduce((a, l) => a + +l[col], 0);
const ob = { m45: soma('masculino', 2), f45: soma('feminino', 2), m384: soma('masculino', 3), f384: soma('feminino', 3) };
const tot = ler('precisao_ampliada/oe_br_total.csv')[1], t4 = ler('precisao_ampliada/oe_br4_total.csv')[1];
const meso = ler('precisao_ampliada/oe_br_sitio.csv').find(l => l[0] === 'Mesotelioma');
const espMesoGBD = +meso[3];
const saida = ['base,sexo,obitos_sim,paf_gbd,esperado_sim,notificados,razao_pct'];
const nac = ['base,grupo,notificados,esperado,razao_pct'];
const C38 = { m: 2, f: 2 };
for (const [base, om, of, xm, xf] of [['C45', ob.m45, ob.f45, 0, 0], ['C45+C38.4', ob.m45 + ob.m384, ob.f45 + ob.f384, C38.m, C38.f]]) {
  const em = om * paf.m, ef = of * paf.f, nm = H.n + xm, nf = M.n + xf;
  saida.push([base, 'masculino', om, paf.m.toFixed(5), em.toFixed(3), nm, (100 * nm / em).toFixed(4)].join(','));
  saida.push([base, 'feminino', of, paf.f.toFixed(5), ef.toFixed(3), nf, (100 * nf / ef).toFixed(4)].join(','));
  saida.push([base, 'ambos', om + of, '', (em + ef).toFixed(3), nm + nf, (100 * (nm + nf) / (em + ef)).toFixed(4)].join(','));
  const e7 = +tot[3] - espMesoGBD + em + ef, e4 = +t4[3] - espMesoGBD + em + ef;
  nac.push([base, 'sete sitios', +tot[1] + xm + xf, e7.toFixed(3), (100 * (+tot[1] + xm + xf) / e7).toFixed(4)].join(','));
  nac.push([base, 'quatro sitios', +t4[1] + xm + xf, e4.toFixed(3), (100 * (+t4[1] + xm + xf) / e4).toFixed(4)].join(','));
}
fs.writeFileSync(path.join(R, 'oe_sensibilidade_sim_mesotelioma.csv'), '﻿' + saida.join('\n') + '\n\n' + nac.join('\n') + '\n');
console.log(saida.join('\n')); console.log(nac.join('\n'));
