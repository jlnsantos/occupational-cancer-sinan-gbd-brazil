// amianto-reescalado.js
// Análise de sensibilidade. O GBD estima mais mesotelioma no Brasil do que o SIM registra,
// e usa a mortalidade por mesotelioma para modelar a exposição ao amianto. Aqui o componente do amianto é reduzido na mesma
// proporção que separa o SIM do GBD no mesotelioma, por sexo e ano, nos quatro sítios ligados ao amianto.
//   k(sexo, ano) = óbitos de mesotelioma no SIM / incidência de mesotelioma do GBD (Brasil), base C45 ou C45 + C38.4
//   Pulmão, laringe e ovário: PAF sem amianto = 1 - (1 - PAF conjunta) / (1 - PAF amianto)
//                             PAF nova = 1 - (1 - PAF sem amianto) × (1 - k × PAF amianto)
//   Mesotelioma: esperado novo = esperado do GBD × k (a fração toda do mesotelioma vem do amianto)
//   Leucemia, rim e nasofaringe: sem mudança.
// Frações de YLD, como na análise principal; nível Brasil por sexo e ano. Intervalo: o da análise principal reescalado
// pela razão entre esperados (aproximação declarada).
// Uso: node amianto-reescalado.js <pasta GBD2023_OCUPACIONAL_NEOPLASIAS> <pasta resultados_oe>
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const [GBD, RES] = process.argv.slice(2);
const TAR = process.platform === 'win32' ? 'C:\\Windows\\System32\\tar.exe' : 'tar';
function parse(t) { const L = t.replace(/^\uFEFF/, '').split(/\r?\n/).filter(Boolean);
  const sp = l => { const o = []; let c = '', q = false; for (const ch of l) { if (ch === '"') q = !q; else if (ch === ',' && !q) { o.push(c); c = ''; } else c += ch; } o.push(c); return o; };
  const h = sp(L[0]); return L.slice(1).map(l => { const v = sp(l); const r = {}; h.forEach((k, i) => r[k] = v[i]); return r; }); }
const zips = fs.readdirSync(GBD).filter(n => n.endsWith('.zip'));
const lerZip = pref => { const z = path.join(GBD, zips.find(n => n.startsWith(pref)));
  const nome = execFileSync(TAR, ['-tf', z]).toString().split(/\r?\n/).find(n => n.endsWith('.csv'));
  return parse(execFileSync(TAR, ['-xOf', z, nome], { maxBuffer: 1 << 30 }).toString('utf8')); };
const SIT = { 'Câncer de traqueia, brônquios e pulmão':'Pulmão','Mesotelioma':'Mesotelioma','Câncer de Laringe':'Laringe','Leucemia':'Leucemia','Câncer de nasofaringe':'Nasofaringe','Câncer de ovário':'Ovário','Câncer renal':'Rim' };
const SEXOS = ['Masculino', 'Feminino'], ANOS = []; for (let a = 2007; a <= 2023; a++) ANOS.push(a);
const k3 = (s, sx, a) => [s, sx, a].join('|');
const PAF = {}, INC = {}, ASB = {};
for (const r of [...lerZip('A1_PAF_carcinogenos_UF_sexo_2007-2022'), ...lerZip('A1_PAF_carcinogenos_UF_sexo_2023')])
  if (r.location_name === 'Brasil' && r.metric_name === 'Percentual' && r.measure_name.startsWith('YLD') && SEXOS.includes(r.sex_name) && SIT[r.cause_name]) PAF[k3(SIT[r.cause_name], r.sex_name, +r.year)] = +r.val;
for (const r of lerZip('B_incidencia'))
  if (r.location_name === 'Brasil' && SEXOS.includes(r.sex_name) && SIT[r.cause_name]) INC[k3(SIT[r.cause_name], r.sex_name, +r.year)] = +r.val;
for (const r of lerZip('E_PAF_amianto'))
  if (r.measure_name.startsWith('YLD') && r.metric_name === 'Percentual') ASB[k3(SIT[r.cause_name], r.sex_name, +r.year)] = +r.val;
const simL = fs.readFileSync(path.join(RES, 'sim_c45_c384_obitos_2007_2023.csv'), 'utf8').replace(/^\uFEFF/, '').trim().split(/\r?\n/).slice(1).map(l => l.split(','));
const SIM = {}; for (const [a, sx, c45, c384] of simL) { if (sx !== 'masculino' && sx !== 'feminino') continue; // sexo ignorado fica de fora, como na sensibilidade do SIM
  SIM[(sx === 'masculino' ? 'Masculino' : 'Feminino') + '|' + a] = { C45: +c45, 'C45+C38.4': +c45 + +c384 }; }
const tot = parse(fs.readFileSync(path.join(RES, 'precisao_ampliada', 'oe_br_total.csv'), 'utf8'))[0];
const E0 = +tot.esperado, RLI = +tot.razao_li, RLS = +tot.razao_ls;
// Numerador da análise principal e limite superior (Tabela S6): pares do GBD mais as notificações sem CID, com CID inválido
// ou fora dos capítulos C e D e com C80, lidas de fora_dos_pares_por_grupo_cid.csv (analise-agentes-fora.js).
const FORA = Object.fromEntries(parse(fs.readFileSync(path.join(RES, 'fora_dos_pares_por_grupo_cid.csv'), 'utf8')).map(r => [r.grupo_cid, +r.n_2007_2023]));
const O = +tot.notificados;
if (FORA['Pares do GBD'] !== O) throw new Error('pares do GBD diferentes do numerador principal');
const O_TETO = ['Pares do GBD', 'Sem CID', 'CID inválido ou fora de C e D', 'C80 localização não especificada'].reduce((t, g) => { if (FORA[g] === undefined) throw new Error('falta ' + g); return t + FORA[g]; }, 0);
console.log('numerador', O, '| teto do numerador', O_TETO);
const sitios = Object.values(SIT), out = ['base,sitio,esperado_principal,esperado_reescalado,fator'];
const res = {};
let conf = 0; // conferência do esperado principal pelo nível Brasil
for (const base of ['C45', 'C45+C38.4']) {
  const E = {}, E1 = {};
  for (const s of sitios) { E[s] = 0; E1[s] = 0; }
  for (const sx of SEXOS) for (const a of ANOS) {
    const kk = SIM[sx + '|' + a][base] / INC[k3('Mesotelioma', sx, a)];
    if (kk > 1) throw new Error('k > 1 em ' + sx + ' ' + a);
    for (const s of sitios) { const key = k3(s, sx, a); if (INC[key] === undefined) continue;
      const pAll = PAF[key], e = INC[key] * pAll; let e1 = e;
      if (s === 'Mesotelioma') e1 = e * kk;
      else if (ASB[key] !== undefined) { const pA = ASB[key]; const pSem = Math.max(0, 1 - (1 - pAll) / (1 - pA)); e1 = INC[key] * (1 - (1 - pSem) * (1 - kk * pA)); }
      E[s] += e; E1[s] += e1; if (base === 'C45') conf += e; } }
  let t0 = 0, t1 = 0; for (const s of sitios) { t0 += E[s]; t1 += E1[s]; out.push([base, s, E[s].toFixed(1), E1[s].toFixed(1), (E1[s] / E[s]).toFixed(4)].join(',')); }
  out.push([base, 'Total', t0.toFixed(1), t1.toFixed(1), (t1 / t0).toFixed(4)].join(','));
  res[base] = { t0, t1 };
}
console.log('esperado principal pelo nível Brasil', conf.toFixed(1), '| arquivo', E0.toFixed(1));
const linhas = ['cenario,base,notificados,esperado,razao_pct,razao_li,razao_ls'];
for (const base of ['C45', 'C45+C38.4']) { const { t1 } = res[base], f = E0 / t1;
  linhas.push(['amianto reescalado', base, O, t1.toFixed(1), (100 * O / t1).toFixed(2), (RLI * f).toFixed(2), (RLS * f).toFixed(2)].join(','));
  linhas.push(['amianto reescalado e teto do numerador', base, O_TETO, t1.toFixed(1), (100 * O_TETO / t1).toFixed(2), (RLI * f * O_TETO / O).toFixed(2), (RLS * f * O_TETO / O).toFixed(2)].join(',')); }
fs.writeFileSync(path.join(RES, 'oe_amianto_reescalado.csv'), '\uFEFF' + out.join('\n') + '\n\n' + linhas.join('\n') + '\n');
console.log(out.join('\n')); console.log(linhas.join('\n'));
// Mesotelioma em 2023 (nota da Tabela S6): óbitos do GBD = óbitos atribuíveis / fração de óbitos, por sexo; incidência do GBD; óbitos do SIM.
const OB = {}; for (const r of lerZip('A1_PAF_carcinogenos_UF_sexo_2023'))
  if (r.location_name === 'Brasil' && r.cause_name === 'Mesotelioma' && r.measure_name.startsWith('Óbitos') && SEXOS.includes(r.sex_name)) OB[r.sex_name + '|' + r.metric_name] = +r.val;
const ob23 = SEXOS.reduce((t, sx) => t + OB[sx + '|Número'] / OB[sx + '|Percentual'], 0);
const inc23 = SEXOS.reduce((t, sx) => t + INC[k3('Mesotelioma', sx, 2023)], 0);
const sim23 = b => SEXOS.reduce((t, sx) => t + SIM[sx + '|2023'][b], 0);
const m23 = ['fonte,medida,valor', `GBD 2023,obitos por mesotelioma,${ob23.toFixed(1)}`, `GBD 2023,casos incidentes de mesotelioma,${inc23.toFixed(1)}`, `SIM 2023,obitos C45,${sim23('C45')}`, `SIM 2023,obitos C38.4,${sim23('C45+C38.4') - sim23('C45')}`];
fs.writeFileSync(path.join(RES, 'mesotelioma_gbd_sim_2023.csv'), '\uFEFF' + m23.join('\n') + '\n');
console.log(m23.join('\n'));
