// analise-agentes-fora.js
// (1) Notificações do SINAN fora dos pares do GBD, por grupo de CID e período.
// (2) Eixo secundário: agentes marcados "sim" na ficha do SINAN contra óbitos atribuíveis por agente no GBD 2023 (Brasil).
// Uso: node analise-agentes-fora.js <pasta GBD2023_OCUPACIONAL_NEOPLASIAS> <pasta agregados_sinan> <pasta de saída>
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const [GBD, SIN, OUT] = process.argv.slice(2);
fs.mkdirSync(OUT, { recursive: true });
const TAR = process.platform === 'win32' ? 'C:\\Windows\\System32\\tar.exe' : 'tar';
function parse(t) {
  const L = t.replace(/^\uFEFF/, '').split(/\r?\n/).filter(Boolean);
  const sp = l => { const o = []; let c = '', q = false; for (const ch of l) { if (ch === '"') q = !q; else if (ch === ',' && !q) { o.push(c); c = ''; } else c += ch; } o.push(c); return o; };
  const h = sp(L[0]); return L.slice(1).map(l => { const v = sp(l); const r = {}; h.forEach((k, i) => r[k] = v[i]); return r; });
}
const lerZip = zip => { const nome = execFileSync(TAR, ['-tf', zip]).toString().split(/\r?\n/).find(n => n.endsWith('.csv')); return parse(execFileSync(TAR, ['-xOf', zip, nome]).toString('utf8')); };
const csv = (cab, linhas) => '\uFEFF' + [cab.join(','), ...linhas.map(l => l.map(v => typeof v === 'string' ? `"${v}"` : v).join(','))].join('\n');
const pct = (a, b) => b ? +(100 * a / b).toFixed(1) : '';

const PARES = new Set(['C11', 'C32', 'C33', 'C34', 'C45', 'C56', 'C64', 'C65', 'C91', 'C92', 'C93', 'C94', 'C95']);
const periodo = a => a <= 2012 ? '2007-2012' : a <= 2018 ? '2013-2018' : '2019-2023';
const PER = ['2007-2012', '2013-2018', '2019-2023'];

// ---- (1) fora dos pares
const grupoCid = c => {
  if (PARES.has(c)) return 'Pares do GBD';
  if (c === 'C44') return 'C44 pele não melanoma';
  if (c === 'C43') return 'C43 melanoma';
  if (c === 'C73') return 'C73 tireoide';
  if (c === 'C67') return 'C67 bexiga';
  if (c === 'C61') return 'C61 próstata';
  if (c === 'C50') return 'C50 mama';
  if (c === 'C16') return 'C16 estômago';
  if (c === 'C80') return 'C80 localização não especificada';
  if (/^C/.test(c)) return 'Outras C00-C97';
  if (/^D/.test(c)) return 'Capítulo D (in situ, benignas, incertas)';
  if (c === 'SEM_CID') return 'Sem CID';
  return 'CID inválido ou fora de C e D';
};
const ag = parse(fs.readFileSync(path.join(SIN, '02_agregado_ano_uf_sexo_faixa_cid3.csv'), 'utf8'));
const T = {}, tot = { total: 0 }; PER.forEach(p => tot[p] = 0);
for (const r of ag) {
  const g = grupoCid(r.cid3), p = periodo(+r.ano), n = +r.n;
  T[g] = T[g] || { total: 0 }; PER.forEach(q => T[g][q] = T[g][q] || 0);
  T[g].total += n; T[g][p] += n; tot.total += n; tot[p] += n;
}
const ordem = Object.keys(T).sort((a, b) => T[b].total - T[a].total);
const lf = ordem.map(g => [g, T[g].total, pct(T[g].total, tot.total), ...PER.flatMap(p => [T[g][p], pct(T[g][p], tot[p])])]);
lf.push(['Total', tot.total, 100, ...PER.flatMap(p => [tot[p], 100])]);
fs.writeFileSync(path.join(OUT, 'fora_dos_pares_por_grupo_cid.csv'), csv(['grupo_cid', 'n_2007_2023', 'pct', ...PER.flatMap(p => ['n_' + p, 'pct_' + p])], lf));

// ---- (2) agentes
const gbd = lerZip(path.join(GBD, fs.readdirSync(GBD).find(n => n.startsWith('A2_')))).filter(r => r.cause_name !== 'Neoplasias');
const MAP = { // campo do SINAN -> agente(s) do GBD
  ASBESTO: ['Exposição ocupacional ao amianto'], SILICA: ['Exposição ocupacional a sílica'], BENZENO: ['Exposição ocupacional ao benzeno'],
  BERILIO: ['Exposição ocupacional ao berílio'], CADMIO: ['Exposição ocupacional ao cádmio'], CROMO: ['Exposição ocupacional ao cromo'],
  NIQUEL: ['Exposição ocupacional ao níquel'], HIDROCARBO: ['Exposição ocupacional a hidrocarbonetos aromáticos policíclicos'],
  ALCATRAO: [], AMINA: [], OLEOS: [], IONIZANTES: [], NAO_IONIZA: [], HORMONIO: [], NEOPLASICO: [], OUTRO_EXP: [],
};
const gbdAg = {}; let gbdTot = 0;
for (const r of gbd) { gbdAg[r.rei_name] = gbdAg[r.rei_name] || { val: 0, lo: 0, hi: 0, sitios: [] }; const x = gbdAg[r.rei_name]; x.val += +r.val; x.lo += +r.lower; x.hi += +r.upper; x.sitios.push(r.cause_name.replace('Câncer de ', '').replace('traqueia, brônquios e pulmão', 'pulmão')); gbdTot += +r.val; }
const ex = parse(fs.readFileSync(path.join(SIN, '03_exposicoes_ano_uf_sexo_cid3.csv'), 'utf8'));
const S = {};
for (const r of ex) {
  const k = r.campo; S[k] = S[k] || { rotulo: r.agente, todos: { sim: 0, nao: 0, ign: 0, aus: 0 }, pares: { sim: 0, nao: 0, ign: 0, aus: 0 }, pares2023: { sim: 0 } };
  const add = o => { o.sim += +r.sim; o.nao += +r.nao; o.ign += +r.ignorado; o.aus += +r.ausente; };
  add(S[k].todos); if (PARES.has(r.cid3)) { add(S[k].pares); if (r.ano === '2023') S[k].pares2023.sim += +r.sim; }
}
const fichasTodas = Object.values(S)[0].todos, nTodas = fichasTodas.sim + fichasTodas.nao + fichasTodas.ign + fichasTodas.aus;
const fp = Object.values(S)[0].pares, nPares = fp.sim + fp.nao + fp.ign + fp.aus;
const la = Object.entries(S).sort((a, b) => b[1].todos.sim - a[1].todos.sim).map(([k, s]) => {
  const g = MAP[k] || []; const gv = g.reduce((t, n) => t + (gbdAg[n] ? gbdAg[n].val : 0), 0);
  return [s.rotulo, k, s.todos.sim, pct(s.todos.sim, nTodas), pct(s.todos.ign + s.todos.aus, nTodas), s.pares.sim, pct(s.pares.sim, nPares), s.pares2023.sim,
    g.length ? g.map(n => n.replace(/Exposição (ocupacional|profissional) (ao|a) /, '')).join('; ') : 'sem agente correspondente no GBD 2023',
    g.length ? +gv.toFixed(0) : '', g.length ? pct(gv, gbdTot) : ''];
});
for (const [n, x] of Object.entries(gbdAg)) if (!Object.values(MAP).flat().includes(n))
  la.push(['(sem campo no SINAN)', '', '', '', '', '', '', '', n.replace(/Exposição (ocupacional|profissional) (ao|a) /, ''), +x.val.toFixed(0), pct(x.val, gbdTot)]);
fs.writeFileSync(path.join(OUT, 'agentes_sinan_contra_gbd2023.csv'), csv(['agente_sinan', 'campo', 'sim_todas_fichas', 'pct_sim_todas', 'pct_ignorado_ou_vazio_todas', 'sim_fichas_nos_pares', 'pct_sim_nos_pares', 'sim_pares_2023', 'agente_gbd', 'obitos_atribuiveis_gbd_brasil_2023', 'pct_dos_obitos_atribuiveis_gbd'], la));
const lg = Object.entries(gbdAg).sort((a, b) => b[1].val - a[1].val).map(([n, x]) => [n.replace(/Exposição (ocupacional|profissional) (ao|a) /, ''), +x.val.toFixed(0), +x.lo.toFixed(0), +x.hi.toFixed(0), pct(x.val, gbdTot), [...new Set(x.sitios)].join('; ')]);
fs.writeFileSync(path.join(OUT, 'gbd2023_obitos_por_agente_brasil.csv'), csv(['agente', 'obitos', 'li', 'ls', 'pct', 'sitios'], lg));

console.log('fichas totais', nTodas, 'fichas nos pares', nPares, 'óbitos atribuíveis GBD 2023 (soma por agente e sítio)', gbdTot.toFixed(0));
console.log('\nFora dos pares'); lf.forEach(l => console.log(l.join(' | ')));
console.log('\nAgentes'); la.forEach(l => console.log(l.join(' | ')));
