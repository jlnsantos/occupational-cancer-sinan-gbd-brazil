// analise-oe.js
// Casos notificados no SINAN (O) contra casos incidentes atribuíveis a carcinógenos ocupacionais esperados pelo GBD 2023 (E).
// E = fração atribuível (PAF) × incidência, por localização, UF de residência, sexo e ano, 2007-2023.
// Incerteza por Monte Carlo: PAF e incidência em log-normal com mediana no valor do GBD e desvio tirado do UI 95%,
// um sorteio comum a todas as células em cada iteração (correlação perfeita entre células, escolha conservadora).
// Uso: node analise-oe.js <pasta GBD2023_OCUPACIONAL_NEOPLASIAS> <pasta agregados_sinan> <pasta de saída>
// Grava também <pasta de saída>/precisao_ampliada, lida por reconciliacao/sensibilidade-sim.js, amianto-reescalado.js e tabelas-formato.js.
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const [GBD, SIN, OUT] = process.argv.slice(2);
if (!OUT) { console.error('uso: node analise-oe.js <gbd> <sinan> <saida>'); process.exit(1); }
fs.mkdirSync(OUT, { recursive: true });

function parse(t) {
  const L = t.replace(/^﻿/, '').split(/\r?\n/).filter(Boolean);
  const sp = l => { const o = []; let c = '', q = false; for (const ch of l) { if (ch === '"') q = !q; else if (ch === ',' && !q) { o.push(c); c = ''; } else c += ch; } o.push(c); return o; };
  const h = sp(L[0]); return L.slice(1).map(l => { const v = sp(l); const r = {}; h.forEach((k, i) => r[k] = v[i]); return r; });
}
const lerZip = (zip) => {
  const nome = execFileSync(TAR, ['-tf', zip]).toString().split(/\r?\n/).find(n => n.endsWith('.csv'));
  return parse(execFileSync(TAR, ['-xOf', zip, nome], { maxBuffer: 1 << 30 }).toString('utf8'));
};
const TAR = process.platform === 'win32' ? 'C:\\Windows\\System32\\tar.exe' : 'tar';
const zips = fs.readdirSync(GBD).filter(n => n.endsWith('.zip'));
const zipDe = pref => path.join(GBD, zips.find(n => n.startsWith(pref)));

const UF = { 'Acre':'AC','Alagoas':'AL','Amapá':'AP','Amazonas':'AM','Bahia':'BA','Ceará':'CE','Distrito Federal':'DF','Espírito Santo':'ES','Goiás':'GO','Maranhão':'MA','Mato Grosso':'MT','Mato Grosso do Sul':'MS','Minas Gerais':'MG','Pará':'PA','Paraíba':'PB','Paraná':'PR','Pernambuco':'PE','Piauí':'PI','Rio de Janeiro':'RJ','Rio Grande do Norte':'RN','Rio Grande do Sul':'RS','Rondônia':'RO','Roraima':'RR','Santa Catarina':'SC','São Paulo':'SP','Sergipe':'SE','Tocantins':'TO','Brasil':'BR' };
const SITIO = { 'Câncer de traqueia, brônquios e pulmão':'Pulmão','Mesotelioma':'Mesotelioma','Câncer de Laringe':'Laringe','Leucemia':'Leucemia','Câncer de nasofaringe':'Nasofaringe','Câncer de ovário':'Ovário','Câncer renal':'Rim' };
const CID = { Pulmão:['C33','C34'], Mesotelioma:['C45'], Laringe:['C32'], Leucemia:['C91','C92','C93','C94','C95'], Nasofaringe:['C11'], Ovário:['C56'], Rim:['C64','C65'] };
const cid2sitio = {}; for (const [s, cs] of Object.entries(CID)) for (const c of cs) cid2sitio[c] = s;
const AMIANTO = new Set(['Pulmão', 'Mesotelioma', 'Laringe', 'Ovário']);
const SITIOS = Object.keys(CID), SEXOS = ['Masculino', 'Feminino'], ANOS = []; for (let a = 2007; a <= 2023; a++) ANOS.push(a);

// ---- GBD
const pafRows = [...lerZip(zipDe('A1_PAF_carcinogenos_UF_sexo_2007-2022')), ...lerZip(zipDe('A1_PAF_carcinogenos_UF_sexo_2023'))]
  .filter(r => r.metric_name === 'Percentual' && SEXOS.includes(r.sex_name) && SITIO[r.cause_name]);
const incRows = lerZip(zipDe('B_incidencia')).filter(r => SEXOS.includes(r.sex_name) && SITIO[r.cause_name]);
const chave = (loc, sexo, ano, sit) => [loc, sexo, ano, sit].join('|');
const PAF = { YLD: {}, OBI: {} }, INC = {};
for (const r of pafRows) PAF[r.measure_name.startsWith('YLD') ? 'YLD' : 'OBI'][chave(UF[r.location_name], r.sex_name, +r.year, SITIO[r.cause_name])] = [+r.val, +r.lower, +r.upper];
for (const r of incRows) INC[chave(UF[r.location_name], r.sex_name, +r.year, SITIO[r.cause_name])] = [+r.val, +r.lower, +r.upper];

// células esperadas
const LOCS = Object.values(UF);
const celulas = [];
for (const loc of LOCS) for (const sexo of SEXOS) for (const ano of ANOS) for (const sit of SITIOS) {
  const k = chave(loc, sexo, ano, sit);
  if (!INC[k]) { if (!(sit === 'Ovário' && sexo === 'Masculino')) throw new Error('incidência ausente ' + k); continue; }
  if (!PAF.YLD[k] || !PAF.OBI[k]) throw new Error('PAF ausente ' + k);
  celulas.push({ loc, sexo, ano, sit, inc: INC[k], py: PAF.YLD[k], po: PAF.OBI[k] });
}
const sdLog = ([v, lo, hi]) => (lo > 0 && hi > 0 && hi > lo) ? (Math.log(hi) - Math.log(lo)) / 3.92 : 0;
for (const c of celulas) { c.sdI = sdLog(c.inc); c.sdY = sdLog(c.py); c.sdO = sdLog(c.po); }

// ---- SINAN observado (UF de residência, sexo, ano de notificação, CID3)
const sinan = parse(fs.readFileSync(path.join(SIN, '02_agregado_ano_uf_sexo_faixa_cid3.csv'), 'utf8'));
const OBS = {}; let obsSexoIgn = 0, obsTotalPares = 0;
for (const r of sinan) {
  const sit = cid2sitio[r.cid3]; if (!sit) continue;
  obsTotalPares += +r.n;
  if (!SEXOS.includes(r.sexo)) { obsSexoIgn += +r.n; continue; }
  for (const loc of [r.uf, 'BR']) { const k = chave(loc, r.sexo, +r.ano, sit); OBS[k] = (OBS[k] || 0) + +r.n; }
}

// ---- Monte Carlo
const N = 2000;
let seed = 20261213; const rnd = () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };
const norm = () => { let u = 0, v = 0; while (!u) u = rnd(); while (!v) v = rnd(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
const Z = Array.from({ length: N }, () => [norm(), norm(), norm()]); // incidência, PAF YLD, PAF óbitos

// agrupamentos pedidos: cada um é uma função célula -> rótulo (ou null)
const GRUPOS = {
  br_ano: c => c.loc === 'BR' ? String(c.ano) : null,
  br_sitio: c => c.loc === 'BR' ? c.sit : null,
  br_sitio_ano: c => c.loc === 'BR' ? c.sit + '|' + c.ano : null,
  br_sexo: c => c.loc === 'BR' ? c.sexo : null,
  br_sexo_sitio: c => c.loc === 'BR' ? c.sexo + '|' + c.sit : null,
  br_periodo: c => c.loc === 'BR' ? (c.ano <= 2012 ? '2007-2012' : c.ano <= 2018 ? '2013-2018' : '2019-2023') : null,
  br_total: c => c.loc === 'BR' ? 'Brasil 2007-2023' : null,
  uf_total: c => c.loc !== 'BR' ? c.loc : null,
  uf_periodo: c => c.loc !== 'BR' ? c.loc + '|' + (c.ano <= 2018 ? '2007-2018' : '2019-2023') : null,
  uf_sitio: c => c.loc !== 'BR' ? c.loc + '|' + c.sit : null,
  soma_uf_total: c => c.loc !== 'BR' ? 'Soma das UF 2007-2023' : null,
  // quatro sitios ligados ao amianto (pulmao, mesotelioma, laringe, ovario), ao lado dos sete
  br4_total: c => c.loc === 'BR' && AMIANTO.has(c.sit) ? 'Brasil 2007-2023, 4 sitios' : null,
  br4_periodo: c => c.loc === 'BR' && AMIANTO.has(c.sit) ? (c.ano <= 2012 ? '2007-2012' : c.ano <= 2018 ? '2013-2018' : '2019-2023') : null,
  br4_sexo: c => c.loc === 'BR' && AMIANTO.has(c.sit) ? c.sexo : null,
  uf4_total: c => c.loc !== 'BR' && AMIANTO.has(c.sit) ? c.loc : null,
  uf4_periodo: c => c.loc !== 'BR' && AMIANTO.has(c.sit) ? c.loc + '|' + (c.ano <= 2018 ? '2007-2018' : '2019-2023') : null,
};
const q = (arr, p) => { const s = [...arr].sort((a, b) => a - b); const i = (s.length - 1) * p; const lo = Math.floor(i); return s[lo] + (s[Math.ceil(i)] - s[lo]) * (i - lo); };
const fmt = (x, d = 1) => Number.isFinite(x) ? x.toFixed(d) : '';

const resultados = {};
for (const [nome, f] of Object.entries(GRUPOS)) {
  const G = {};
  for (const c of celulas) {
    const g = f(c); if (g === null) continue;
    if (!G[g]) G[g] = { obs: 0, inc: 0, eY: new Float64Array(N), eO: new Float64Array(N), pontoY: 0, pontoO: 0 };
    const x = G[g];
    x.inc += c.inc[0]; x.pontoY += c.inc[0] * c.py[0]; x.pontoO += c.inc[0] * c.po[0];
    for (let d = 0; d < N; d++) {
      const inc = c.inc[0] * Math.exp(c.sdI * Z[d][0]);
      x.eY[d] += inc * Math.min(1, c.py[0] * Math.exp(c.sdY * Z[d][1]));
      x.eO[d] += inc * Math.min(1, c.po[0] * Math.exp(c.sdO * Z[d][2]));
    }
  }
  for (const c of celulas) { const g = f(c); if (g !== null) G[g].obs += OBS[chave(c.loc, c.sexo, c.ano, c.sit)] || 0; }
  const linhas = Object.entries(G).sort().map(([g, x]) => {
    const rY = Array.from(x.eY, e => 100 * x.obs / e), rO = Array.from(x.eO, e => 100 * x.obs / e);
    return { grupo: g, notificados: x.obs, incidencia_gbd: Math.round(x.inc),
      esperado: x.pontoY, esperado_li: q(x.eY, .025), esperado_ls: q(x.eY, .975),
      razao_pct: 100 * x.obs / x.pontoY, razao_li: q(rY, .025), razao_ls: q(rY, .975),
      esperado_obitosPAF: x.pontoO, razao_obitosPAF_pct: 100 * x.obs / x.pontoO, razao_obitosPAF_li: q(rO, .025), razao_obitosPAF_ls: q(rO, .975) };
  });
  resultados[nome] = linhas;
  const cab = Object.keys(linhas[0]);
  // Mesma tabela duas vezes: arredondada como no artigo e, em precisao_ampliada/, com 4 casas nas razões e 3 nos esperados.
  for (const [dir, dr, de] of [[OUT, 2, 1], [path.join(OUT, 'precisao_ampliada'), 4, 3]]) { fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, `oe_${nome}.csv`), '﻿' + [cab.join(','), ...linhas.map(l => cab.map(k => typeof l[k] === 'number' ? fmt(l[k], k.startsWith('razao') ? dr : (k === 'notificados' || k === 'incidencia_gbd') ? 0 : de) : `"${l[k]}"`).join(','))].join('\n')); }
}

// ---- conferências
const soma = resultados.soma_uf_total[0], br = resultados.br_total[0];
const conf = {
  celulas: celulas.length, sorteios: N, semente: 20261213,
  notificados_nos_pares_2007_2023: obsTotalPares, notificados_sexo_ignorado_fora_da_razao: obsSexoIgn,
  esperado_brasil_2007_2023: Math.round(br.esperado), esperado_soma_uf_2007_2023: Math.round(soma.esperado),
  diferenca_brasil_vs_soma_uf_pct: fmt(100 * (soma.esperado - br.esperado) / br.esperado, 2),
  notificados_brasil: br.notificados, notificados_soma_uf: soma.notificados,
};
fs.writeFileSync(path.join(OUT, 'conferencias.json'), JSON.stringify(conf, null, 2));
console.log(JSON.stringify(conf, null, 2));
for (const n of ['br_total', 'br_periodo', 'br_sitio', 'br_sexo']) {
  console.log('\n== ' + n);
  for (const l of resultados[n]) console.log(`${l.grupo.padEnd(18)} O=${String(l.notificados).padStart(5)}  E=${fmt(l.esperado, 0).padStart(7)} (${fmt(l.esperado_li, 0)}-${fmt(l.esperado_ls, 0)})  O/E=${fmt(l.razao_pct, 2)}% (${fmt(l.razao_li, 2)}-${fmt(l.razao_ls, 2)})  [PAF óbitos ${fmt(l.razao_obitosPAF_pct, 2)}%]`);
}
