// paf-por-idade.js
// Sensibilidade: esperado com fração atribuível e incidência por faixa etária de 5 anos (Brasil, 2007, 2015 e 2023),
// contra o esperado principal com fração e incidência de todas as idades.
// fator(sítio, sexo, ano) = soma_idade(PAF_idade × Inc_idade) / (PAF_todas × Inc_todas); anos intermediários por interpolação linear.
// Uso: node paf-por-idade.js <pasta GBD2023_OCUPACIONAL_NEOPLASIAS> <zip incidência por idade> <zips PAF por idade...> --oe <pasta resultados_oe>
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const args = process.argv.slice(2); const iOE = args.indexOf('--oe'); const OE = args[iOE + 1];
const [GBD, ZINC, ...ZPAF] = args.slice(0, iOE);
const TAR = process.platform === 'win32' ? 'C:\\Windows\\System32\\tar.exe' : 'tar';
function parse(t) {
  const L = t.replace(/^\uFEFF/, '').split(/\r?\n/).filter(Boolean);
  const sp = l => { const o = []; let c = '', q = false; for (const ch of l) { if (ch === '"') q = !q; else if (ch === ',' && !q) { o.push(c); c = ''; } else c += ch; } o.push(c); return o; };
  const h = sp(L[0]); return L.slice(1).map(l => { const v = sp(l); const r = {}; h.forEach((k, i) => r[k] = v[i]); return r; });
}
const lerZip = zip => { const n = execFileSync(TAR, ['-tf', zip]).toString().split(/\r?\n/).find(x => x.endsWith('.csv')); return parse(execFileSync(TAR, ['-xOf', zip, n], { maxBuffer: 1 << 30 }).toString('utf8')); };
const SITIO = { 'Câncer de traqueia, brônquios e pulmão':'Pulmão','Mesotelioma':'Mesotelioma','Câncer de Laringe':'Laringe','Leucemia':'Leucemia','Câncer de nasofaringe':'Nasofaringe','Câncer de ovário':'Ovário','Câncer renal':'Rim' };
const AM = new Set(['Pulmão', 'Mesotelioma', 'Laringe', 'Ovário']);
const SEXOS = ['Masculino', 'Feminino'], ANC = [2007, 2015, 2023];
const k = (...a) => a.join('|');
const TODAS = 'Todas as idades';

// por idade
const INC = {}, PAF = {}, idades = new Set();
for (const r of lerZip(ZINC)) if (r.location_name === 'Brasil' && SITIO[r.cause_name] && r.metric_name === 'Número') { INC[k(SITIO[r.cause_name], r.sex_name, +r.year, r.age_name)] = +r.val; idades.add(r.age_name); }
for (const z of ZPAF) for (const r of lerZip(z)) if (r.location_name === 'Brasil' && SITIO[r.cause_name] && r.metric_name === 'Percentual' && r.measure_name.startsWith('YLD')) PAF[k(SITIO[r.cause_name], r.sex_name, +r.year, r.age_name)] = +r.val;
const faixas = [...idades].filter(a => a !== TODAS);
console.log('faixas', faixas.length, '| linhas incidência', Object.keys(INC).length, '| linhas PAF', Object.keys(PAF).length);

// fator nos anos-âncora e conferência da soma das faixas
const F = {};
for (const sit of Object.values(SITIO)) for (const sx of SEXOS) for (const a of ANC) {
  if (sit === 'Ovário' && sx === 'Masculino') continue;
  const iT = INC[k(sit, sx, a, TODAS)], pT = PAF[k(sit, sx, a, TODAS)];
  if (iT == null || pT == null) { console.log('falta', sit, sx, a, iT, pT); continue; }
  let soma = 0, somaInc = 0;
  for (const f of faixas) { const i = INC[k(sit, sx, a, f)] || 0, p = PAF[k(sit, sx, a, f)] || 0; soma += i * p; somaInc += i; }
  F[k(sit, sx, a)] = soma / (iT * pT);
  console.log(sit.padEnd(12), sx.padEnd(10), a, 'fator', (soma / (iT * pT)).toFixed(3), '| soma das faixas / todas as idades', (somaInc / iT).toFixed(4));
}
const fator = (sit, sx, a) => { if (a <= 2015) { const w = (a - 2007) / 8; return F[k(sit, sx, 2007)] * (1 - w) + F[k(sit, sx, 2015)] * w; } const w = (a - 2015) / 8; return F[k(sit, sx, 2015)] * (1 - w) + F[k(sit, sx, 2023)] * w; };

// esperado principal (todas as idades) por sítio, sexo e ano, Brasil, dos arquivos já usados
const zips = fs.readdirSync(GBD).filter(n => n.endsWith('.zip')); const zipDe = p => path.join(GBD, zips.find(n => n.startsWith(p)));
const P0 = {}, I0 = {};
for (const r of [...lerZip(zipDe('A1_PAF_carcinogenos_UF_sexo_2007-2022')), ...lerZip(zipDe('A1_PAF_carcinogenos_UF_sexo_2023'))])
  if (r.location_name === 'Brasil' && SITIO[r.cause_name] && r.metric_name === 'Percentual' && r.measure_name.startsWith('YLD') && SEXOS.includes(r.sex_name)) P0[k(SITIO[r.cause_name], r.sex_name, +r.year)] = +r.val;
for (const r of lerZip(zipDe('B_incidencia'))) if (r.location_name === 'Brasil' && SITIO[r.cause_name] && SEXOS.includes(r.sex_name)) I0[k(SITIO[r.cause_name], r.sex_name, +r.year)] = +r.val;
for (const a of ANC) for (const sit of Object.values(SITIO)) for (const sx of SEXOS) { const kk = k(sit, sx, a); if (P0[kk] && PAF[k(sit, sx, a, TODAS)] && Math.abs(P0[kk] / PAF[k(sit, sx, a, TODAS)] - 1) > 1e-6) console.log('AVISO PAF todas as idades difere', kk); }

const sp = l => { const o = []; let c = '', q = false; for (const ch of l) { if (ch === '"') q = !q; else if (ch === ',' && !q) { o.push(c); c = ''; } else c += ch; } o.push(c); return o; };
const lerOE = n => fs.readFileSync(path.join(OE, `oe_${n}.csv`), 'utf8').replace(/^\uFEFF/, '').trim().split('\n').slice(1).map(sp);
const per = a => a <= 2012 ? '2007-2012' : a <= 2018 ? '2013-2018' : '2019-2023';
const grupos = {};
const soma = (g, e0, e1) => { grupos[g] = grupos[g] || [0, 0]; grupos[g][0] += e0; grupos[g][1] += e1; };
for (let a = 2007; a <= 2023; a++) for (const sit of Object.values(SITIO)) for (const sx of SEXOS) {
  const kk = k(sit, sx, a); if (!I0[kk]) continue;
  const e0 = P0[kk] * I0[kk], e1 = e0 * fator(sit, sx, a);
  for (const g of ['total', per(a), 'sexo:' + sx, 'sitio:' + sit, ...(AM.has(sit) ? ['4:total', '4:' + per(a), '4:sexo:' + sx] : [])]) soma(g, e0, e1);
}
const ref = { total: lerOE('br_total')[0], '4:total': lerOE('br4_total')[0] };
for (const e of lerOE('br_periodo')) ref[e[0]] = e; for (const e of lerOE('br4_periodo')) ref['4:' + e[0]] = e;
for (const e of lerOE('br_sexo')) ref['sexo:' + e[0]] = e; for (const e of lerOE('br4_sexo')) ref['4:sexo:' + e[0]] = e;
for (const e of lerOE('br_sitio')) ref['sitio:' + e[0]] = e;
const out = [['grupo', 'notificados', 'esperado_todas_idades', 'esperado_por_idade', 'fator', 'razao_pct_principal', 'razao_pct_por_idade', 'razao_li', 'razao_ls']];
console.log('\ngrupo | n | E todas as idades | E por idade | fator | O/E principal | O/E por idade (II escalado)');
for (const [g, [e0, e1]] of Object.entries(grupos)) {
  const r = ref[g]; if (!r) continue; const n = +r[1], f = e1 / e0, esp = +r[3], li = +r[4] * f, ls = +r[5] * f;
  const lin = [g, n, e0.toFixed(1), e1.toFixed(1), f.toFixed(3), (100 * n / esp).toFixed(2), (100 * n / (esp * f)).toFixed(2), (100 * n / ls).toFixed(2), (100 * n / li).toFixed(2)];
  if (Math.abs(e0 / esp - 1) > 0.02) lin.push('AVISO esperado difere do principal ' + esp);
  out.push(lin); console.log(lin.join(' | '));
}
fs.writeFileSync(path.join(OE, 'oe_paf_por_idade.csv'), '\uFEFF' + out.map(l => l.map((v, i) => i === 0 ? `"${v}"` : v).join(',')).join('\n'));
console.log('gravado oe_paf_por_idade.csv');
