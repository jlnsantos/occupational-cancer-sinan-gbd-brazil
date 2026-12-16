// sim-mesotelioma.js  Óbitos por mesotelioma (C45) e por neoplasia maligna da pleura (C38.4) no SIM,
// por ano e sexo, a partir dos arquivos nacionais DOBR<ano>.dbc do FTP do DATASUS (óbitos por residência).
// Uso: node sim-mesotelioma.js <pasta temporária> <pasta resultados_oe>
// Grava só contagens agregadas; cada arquivo baixado é apagado depois de lido.
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const { dbcParaDbf, lerDbf } = require('./dbc');
const [TMP, OUT] = process.argv.slice(2);
fs.mkdirSync(TMP, { recursive: true });
const linhas = ['ano,sexo,c45,c384,c38_total,obitos_total'];
for (let ano = 2007; ano <= 2023; ano++) {
  const arq = path.join(TMP, `DOBR${ano}.dbc`);
  execFileSync('curl', ['-s', '--max-time', '1200', '-o', arq, `ftp://ftp.datasus.gov.br/dissemin/publicos/SIM/CID10/DORES/DOBR${ano}.dbc`]);
  const dbf = dbcParaDbf(fs.readFileSync(arq));
  fs.unlinkSync(arq);
  const t = lerDbf(dbf);
  if (dbf.length < t.tamanhoEsperado) throw new Error(`DOBR${ano} truncado`);
  const c = {};
  for (const s of ['1', '2', 'outro']) c[s] = { c45: 0, c384: 0, c38: 0, tot: 0 };
  for (let i = 0; i < t.n; i++) {
    if (t.apagado(i)) continue;
    const sx = t.ler(i, 'SEXO'), k = sx === '1' || sx === '2' ? sx : 'outro';
    const cb = t.ler(i, 'CAUSABAS').toUpperCase();
    c[k].tot++;
    if (cb.startsWith('C45')) c[k].c45++;
    if (cb.startsWith('C38')) { c[k].c38++; if (cb.startsWith('C384')) c[k].c384++; }
  }
  for (const [k, nome] of [['1', 'masculino'], ['2', 'feminino'], ['outro', 'ignorado']]) linhas.push([ano, nome, c[k].c45, c[k].c384, c[k].c38, c[k].tot].join(','));
  console.log(ano, 'registros', t.n, 'C45', c['1'].c45 + c['2'].c45 + c.outro.c45, 'C38.4', c['1'].c384 + c['2'].c384 + c.outro.c384);
}
fs.writeFileSync(path.join(OUT, 'sim_c45_c384_obitos_2007_2023.csv'), '﻿' + linhas.join('\n') + '\n');
console.log('gravado sim_c45_c384_obitos_2007_2023.csv');
