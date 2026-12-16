// Agrega o SINAN CANC 2007-2023 (arquivos anuais públicos do DATASUS, baixados com PySUS 2.11.2 em 20/09/2026).
// Uso: node agrega-sinan.js <pasta com SINAN_CANC_<ano>_BRUTO.csv> <pasta de saida> [<outra pasta de saida> ...]
// Saida so com agregados. Nenhum registro individual e impresso ou gravado.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const [ENTRADA, ...SAIDAS] = process.argv.slice(2);
if (!ENTRADA || !SAIDAS.length) { console.error('uso: node agrega-sinan.js <entrada> <saida> [...]'); process.exit(1); }
const ANOS = Array.from({ length: 17 }, (_, i) => 2007 + i);
const TRAVA_2020_2023 = { 2020: 458, 2021: 361, 2022: 1404, 2023: 2512 };

function parseCSV(txt) {
  txt = txt.replace(/^﻿/, '');
  const rows = []; let row = [], f = '', q = false;
  for (let i = 0; i < txt.length; i++) {
    const c = txt[i];
    if (q) {
      if (c === '"') { if (txt[i + 1] === '"') { f += '"'; i++; } else q = false; }
      else f += c;
    } else if (c === '"') q = true;
    else if (c === ',') { row.push(f); f = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && txt[i + 1] === '\n') i++;
      row.push(f); rows.push(row); row = []; f = '';
    } else f += c;
  }
  if (f !== '' || row.length) { row.push(f); rows.push(row); }
  const head = rows.shift().map(h => h.trim().toUpperCase());
  return { head, rows: rows.filter(r => r.length > 1) };
}

const UF_CODE = { '11':'RO','12':'AC','13':'AM','14':'RR','15':'PA','16':'AP','17':'TO','21':'MA','22':'PI','23':'CE','24':'RN','25':'PB','26':'PE','27':'AL','28':'SE','29':'BA','31':'MG','32':'ES','33':'RJ','35':'SP','41':'PR','42':'SC','43':'RS','50':'MS','51':'MT','52':'GO','53':'DF' };
const UFS = new Set(Object.values(UF_CODE));
const clean = x => { if (x == null) return null; const s = String(x).trim().toUpperCase().replace(/\.0$/, ''); return ['', 'NAN', 'NONE', '<NA>', 'NA'].includes(s) ? null : s; };
const ufNorm = x => { const s = clean(x); if (!s) return null; if (UFS.has(s)) return s; const d = s.replace(/\D/g, ''); return d.length >= 2 ? (UF_CODE[d.slice(0, 2)] || null) : null; };
const sexoNorm = x => ({ F:'Feminino', M:'Masculino', '2':'Feminino', '1':'Masculino', FEMININO:'Feminino', MASCULINO:'Masculino' }[clean(x)] || 'Ignorado');
const idadeAnos = x => { const s = clean(x); if (!s) return null; const d = s.replace(/\D/g, ''); if (!d) return null; const n = +d;
  if (n >= 4000 && n <= 4999) return n - 4000; if (n >= 1000 && n <= 3999) return 0; if (n <= 120) return n; return null; };
const cid3 = x => { const s = clean(x); if (!s) return 'SEM_CID'; const m = s.replace(/[. ]/g, '').match(/^([A-Z])([0-9]{2})/); return m ? m[1] + m[2] : 'CID_INVALIDO'; };
const ehC00C97 = c => /^C[0-9]{2}$/.test(c) && +c.slice(1) <= 97;
const faixa = i => i == null ? 'Ignorada' : i < 18 ? '0-17' : i < 40 ? '18-39' : i < 60 ? '40-59' : i < 65 ? '60-64' : i < 70 ? '65-69' : '70+';

const EXPOS = { ASBESTO:'Asbesto/amianto', CADMIO:'Cádmio', SILICA:'Sílica', CROMO:'Cromo', AMINA:'Aminas aromáticas', NIQUEL:'Níquel', BENZENO:'Benzeno', IONIZANTES:'Radiações ionizantes', ALCATRAO:'Alcatrão', NAO_IONIZA:'Radiações não ionizantes', HIDROCARBO:'Hidrocarbonetos', HORMONIO:'Hormônios', OLEOS:'Óleos minerais', NEOPLASICO:'Antineoplásicos', BERILIO:'Berílio', OUTRO_EXP:'Outras' };
const ROT = { '1':'sim', '2':'nao', '9':'ignorado' };

// 1. Ler
const hashes = {}, colunas = {}; let registros = [];
const fluxo = {};
for (const a of ANOS) {
  const f = path.join(ENTRADA, `SINAN_CANC_${a}_BRUTO.csv`);
  if (!fs.existsSync(f)) throw new Error(`TRAVA: falta ${a}`);
  const buf = fs.readFileSync(f);
  hashes[a] = crypto.createHash('sha256').update(buf).digest('hex');
  const { head, rows } = parseCSV(buf.toString('utf8'));
  colunas[a] = head.length;
  for (const c of ['NU_IDADE_N', 'CS_SEXO', 'SG_UF', 'DIAG_ESP']) if (!head.includes(c)) throw new Error(`campo ${c} ausente em ${a}`);
  fluxo[a] = { ano: a, bruto: rows.length };
  const vistos = new Set();
  for (const r of rows) {
    if (r.length !== head.length) throw new Error(`linha com ${r.length} campos em ${a}, esperado ${head.length}`);
    const chaveDup = r.slice(0, head.indexOf('ANO_ARQ') >= 0 ? head.indexOf('ANO_ARQ') : r.length).join('\u0001');
    if (vistos.has(chaveDup)) continue;
    vistos.add(chaveDup);
    const o = {}; head.forEach((h, i) => o[h] = r[i]); o._ano = a; registros.push(o);
  }
  fluxo[a].sem_duplicatas = vistos.size;
}
for (const [a, n] of Object.entries(TRAVA_2020_2023)) if (fluxo[a].bruto !== n) throw new Error(`TRAVA 2020-2023 ${a}: ${fluxo[a].bruto} contra ${n}`);
console.log('Trava 2020-2023 aprovada');

// 2. Harmonizar
for (const o of registros) {
  const sg = ufNorm(o.SG_UF), mn = ufNorm(o.ID_MN_RESI);
  o.uf = sg || mn || 'IGN'; o.ufPorMun = !sg && !!mn;
  o.sexo = sexoNorm(o.CS_SEXO);
  o.idade = idadeAnos(o.NU_IDADE_N); o.faixa = faixa(o.idade);
  o.cid3 = cid3(o.DIAG_ESP); o.c00c97 = ehC00C97(o.cid3);
  const fl = fluxo[o._ano];
  fl.uf_por_municipio = (fl.uf_por_municipio || 0) + (o.ufPorMun ? 1 : 0);
  fl.uf_ignorada = (fl.uf_ignorada || 0) + (o.uf === 'IGN' ? 1 : 0);
  fl.sexo_ignorado = (fl.sexo_ignorado || 0) + (o.sexo === 'Ignorado' ? 1 : 0);
  fl.idade_ignorada = (fl.idade_ignorada || 0) + (o.faixa === 'Ignorada' ? 1 : 0);
  fl.cid_c00_c97 = (fl.cid_c00_c97 || 0) + (o.c00c97 ? 1 : 0);
}

// 3. Agregados
const conta = (arr, keyFn) => { const m = new Map(); for (const o of arr) { const k = keyFn(o); m.set(k, (m.get(k) || 0) + 1); } return m; };
const agreg = conta(registros, o => [o._ano, o.uf, o.sexo, o.faixa, o.cid3].join('|'));
const porCid = [...conta(registros, o => o.cid3)].sort((a, b) => b[1] - a[1]);
const porFaixa = [...conta(registros, o => o.faixa)].sort();
const porSexo = [...conta(registros, o => o.sexo)].sort();

const expo = new Map(), presentes = [];
for (const [col, rot] of Object.entries(EXPOS)) {
  if (!(col in registros[0])) continue; presentes.push(col);
  for (const o of registros) {
    const v = clean(o[col]); const resp = v ? (ROT[v] || 'ausente') : 'ausente';
    const k = [rot, col, o._ano, o.uf, o.sexo, o.cid3].join('|');
    const e = expo.get(k) || { sim: 0, nao: 0, ignorado: 0, ausente: 0 }; e[resp]++; expo.set(k, e);
  }
}
const resumoExp = {};
for (const [k, e] of expo) { const ag = k.split('|')[0]; const r = resumoExp[ag] || (resumoExp[ag] = { sim: 0, nao: 0, ignorado: 0, ausente: 0 }); for (const c in e) r[c] += e[c]; }

const pct = (col, ign) => ANOS.map(a => { const rs = registros.filter(o => o._ano === a); if (!rs.length || !(col in rs[0])) return ''; const ok = rs.filter(o => { const v = clean(o[col]); return v && !ign.includes(v); }).length; return (100 * ok / rs.length).toFixed(1); });
const compl = { DIAG_ESP_C00_C97: ANOS.map(a => { const rs = registros.filter(o => o._ano === a); return (100 * rs.filter(o => o.c00c97).length / rs.length).toFixed(1); }),
  ID_OCUPA_N: pct('ID_OCUPA_N', ['999999']), SIT_TRAB: pct('SIT_TRAB', ['99', '9']), CNAE: pct('CNAE', ['99999', '999999', '9999999']),
  CAT: pct('CAT', ['9']), CS_RACA: pct('CS_RACA', ['9']), FUMA: pct('FUMA', ['9']) };

// 4. Gravar
const n = registros.length;
const soma = [...agreg.values()].reduce((s, v) => s + v, 0);
if (soma !== n) throw new Error('agregado nao fecha');
const csv = (cab, linhas) => '﻿' + [cab.join(','), ...linhas.map(l => l.join(','))].join('\n') + '\n';
const arquivos = {
  '01_fluxo_por_ano.csv': csv(['ano','bruto','sem_duplicatas','cid_c00_c97','uf_ignorada','sexo_ignorado','idade_ignorada','uf_por_municipio'],
    ANOS.map(a => { const f = fluxo[a]; return [a, f.bruto, f.sem_duplicatas, f.cid_c00_c97 || 0, f.uf_ignorada || 0, f.sexo_ignorado || 0, f.idade_ignorada || 0, f.uf_por_municipio || 0]; })),
  '02_agregado_ano_uf_sexo_faixa_cid3.csv': csv(['ano','uf','sexo','faixa','cid3','n'], [...agreg].sort().map(([k, v]) => [...k.split('|'), v])),
  '03_exposicoes_ano_uf_sexo_cid3.csv': csv(['agente','campo','ano','uf','sexo','cid3','sim','nao','ignorado','ausente'], [...expo].sort().map(([k, e]) => [...k.split('|').map(s => `"${s}"`), e.sim, e.nao, e.ignorado, e.ausente])),
  '04_completude_por_ano.csv': csv(['ano', ...Object.keys(compl)], ANOS.map((a, i) => [a, ...Object.values(compl).map(v => v[i])])),
  '05_total_por_cid3.csv': csv(['cid3','n','pct'], porCid.map(([c, v]) => [c, v, (100 * v / n).toFixed(2)])),
};
const manifesto = { executado: new Date().toISOString(), script: 'agrega-sinan.js', anos: ANOS, unidade: 'ano x UF residencia x sexo x faixa etaria x CID3',
  fonte: 'SINAN CANC, arquivos anuais públicos do DATASUS (PySUS 2.11.2), baixados em 20/09/2026',
  sha256_entrada: hashes, colunas_por_ano: colunas, n_bruto: ANOS.reduce((s, a) => s + fluxo[a].bruto, 0), n_sem_duplicatas: n,
  n_c00_c97: registros.filter(o => o.c00c97).length, campos_exposicao: presentes, node: process.version, privacidade: 'Saida so com agregados.' };
arquivos['manifesto.json'] = JSON.stringify(manifesto, null, 2);

const L = ['RELATORIO SINAN CANC 2007-2023', '', 'ano;bruto;sem_dup;c00_c97;uf_ign;sexo_ign;idade_ign;uf_por_municipio'];
for (const a of ANOS) { const f = fluxo[a]; L.push([a, f.bruto, f.sem_duplicatas, f.cid_c00_c97 || 0, f.uf_ignorada || 0, f.sexo_ignorado || 0, f.idade_ignorada || 0, f.uf_por_municipio || 0].join(';')); }
L.push('', 'Top 20 CID3 (n; %)'); porCid.slice(0, 20).forEach(([c, v]) => L.push(`${c};${v};${(100 * v / n).toFixed(1)}`));
L.push('', 'Faixa etaria (n)'); porFaixa.forEach(([k, v]) => L.push(`${k};${v}`));
L.push('', 'Sexo (n)'); porSexo.forEach(([k, v]) => L.push(`${k};${v}`));
L.push('', 'Exposicoes (sim; nao; ignorado; ausente)');
Object.entries(resumoExp).sort((a, b) => b[1].sim - a[1].sim).forEach(([k, e]) => L.push(`${k};${e.sim};${e.nao};${e.ignorado};${e.ausente}`));
L.push('', 'Completude por ano (%)', 'ano;' + Object.keys(compl).join(';'));
ANOS.forEach((a, i) => L.push([a, ...Object.values(compl).map(v => v[i])].join(';')));
arquivos['RELATORIO.txt'] = L.join('\n') + '\n';

for (const s of SAIDAS) { fs.mkdirSync(s, { recursive: true }); for (const [nome, conteudo] of Object.entries(arquivos)) fs.writeFileSync(path.join(s, nome), conteudo, 'utf8'); }
console.log(arquivos['RELATORIO.txt']);
console.log('Gravado em:', SAIDAS.join(' | '));
