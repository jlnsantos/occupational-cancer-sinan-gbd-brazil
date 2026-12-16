// figuras.js  Gera as Figuras 1 a 3 do artigo em SVG (1600 px de largura, rótulos >= 24 px).
// Uso: node figuras.js <pasta resultados_oe> <pasta de saída> <sufixo de versão>
const fs = require('fs'), path = require('path');
const [RES, OUT, V] = process.argv.slice(2);
fs.mkdirSync(OUT, { recursive: true });
const parse = t => { const L = t.replace(/^﻿/, '').split(/\r?\n/).filter(Boolean); const h = L[0].split(',').map(s => s.replace(/"/g, '')); return L.slice(1).map(l => { const v = l.match(/("[^"]*"|[^,]+)/g).map(s => s.replace(/"/g, '')); const r = {}; h.forEach((k, i) => r[k] = v[i]); return r; }); };
// razão recalculada dos esperados (3 casas) para evitar arredondamento duplo, como em tabelas-formato.js
const ler = n => parse(fs.readFileSync(path.join(RES, n), 'utf8')).map(r => { if (r.esperado !== undefined) { const n = +r.notificados; r.razao_pct = String(100 * n / +r.esperado); r.razao_li = String(100 * n / +r.esperado_ls); r.razao_ls = String(100 * n / +r.esperado_li); } return r; });
const C = { txt: '#191919', txt2: '#666666', grid: '#e3e3e3', axis: '#9c9c9c', blue: '#257de0', blueDk: '#1b64be', orange: '#f47230', zero: '#ececec' };
const FONT = 'font-family="Arial, Helvetica, sans-serif"';
const t = (x, y, s, o = {}) => `<text x="${x}" y="${y}" ${FONT} font-size="${o.size || 26}" fill="${o.fill || C.txt}" text-anchor="${o.anchor || 'start'}"${o.bold ? ' font-weight="bold"' : ''}${o.rot ? ` transform="rotate(${o.rot} ${x} ${y})"` : ''}>${String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')}</text>`;
const svg = (w, h0, body) => { const h = Math.round(h0); return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><rect width="${w}" height="${h}" fill="#ffffff"/>${body}</svg>`; };
const br = (x, d = 0) => x.toFixed(d);   // inglês, ponto decimal
// regra das tabelas: uma casa quando a razão ou o limite superior chega a 10%; † quando há de 1 a 4 notificações
const dr = (...v) => Math.max(...v) >= 10 ? 1 : 2;
const cruz = n => n >= 1 && n <= 4 ? '†' : '';

// ---------- Figura 1: notificações por ano (A) e O/E por ano (B)
{
  const d = ler('oe_br_ano.csv').map(r => ({ ano: +r.grupo, o: +r.notificados, r: +r.razao_pct, lo: +r.razao_li, hi: +r.razao_ls }));
  const W = 1600, H = 1300, L = 170, R = 60, x0 = L, x1 = W - R, bw = (x1 - x0) / d.length;
  const xc = i => x0 + bw * (i + 0.5);
  let b = '';
  // painel A
  const aTop = 90, aBot = 560, aMax = 150, ya = v => aBot - (aBot - aTop) * v / aMax;
  b += t(30, 50, 'a', { size: 34, bold: 1 }) + t(80, 50, 'Cases notified to SINAN in the seven GBD occupational cancer sites', { size: 28 });
  for (const v of [0, 50, 100, 150]) b += `<line x1="${x0}" x2="${x1}" y1="${ya(v)}" y2="${ya(v)}" stroke="${v ? C.grid : C.axis}" stroke-width="2"/>` + t(x0 - 14, ya(v) + 9, v, { anchor: 'end', fill: C.txt2 });
  b += t(50, (aTop + aBot) / 2, 'Notified cases', { rot: -90, anchor: 'middle', fill: C.txt2 });
  d.forEach((p, i) => {
    const w = bw - 14, x = xc(i) - w / 2, y = ya(p.o), h = aBot - y;
    b += `<path d="M${x},${aBot} V${y + 4} Q${x},${y} ${x + 4},${y} H${x + w - 4} Q${x + w},${y} ${x + w},${y + 4} V${aBot} Z" fill="${C.blue}"/>`;
    b += t(xc(i), y - 10, p.o, { anchor: 'middle', size: 24, fill: C.txt2 });
  });
  // painel B
  const bTop = 700, bBot = 1170, bMax = 3, yb = v => bBot - (bBot - bTop) * v / bMax;
  b += t(30, 660, 'b', { size: 34, bold: 1 }) + t(80, 660, 'Notified-to-expected ratio (%), with 95% uncertainty interval', { size: 28 });
  for (const v of [0, 1, 2, 3]) b += `<line x1="${x0}" x2="${x1}" y1="${yb(v)}" y2="${yb(v)}" stroke="${v ? C.grid : C.axis}" stroke-width="2"/>` + t(x0 - 14, yb(v) + 9, br(v, 1), { anchor: 'end', fill: C.txt2 });
  b += t(50, (bTop + bBot) / 2, 'Notified / expected (%)', { rot: -90, anchor: 'middle', fill: C.txt2 });
  d.forEach((p, i) => {
    b += `<line x1="${xc(i)}" x2="${xc(i)}" y1="${yb(p.lo)}" y2="${yb(p.hi)}" stroke="${C.blueDk}" stroke-width="3"/>`;
    for (const v of [p.lo, p.hi]) b += `<line x1="${xc(i) - 10}" x2="${xc(i) + 10}" y1="${yb(v)}" y2="${yb(v)}" stroke="${C.blueDk}" stroke-width="3"/>`;
    b += `<circle cx="${xc(i)}" cy="${yb(p.r)}" r="9" fill="${C.blueDk}" stroke="#ffffff" stroke-width="2"/>`;
  });
  d.forEach((p, i) => { b += t(xc(i), bBot + 40, p.ano, { anchor: 'middle', size: 24, fill: C.txt2, rot: 0 }); });
  b += t((x0 + x1) / 2, bBot + 90, 'Year of notification', { anchor: 'middle', fill: C.txt2 });
  fs.writeFileSync(path.join(OUT, `Fig1_${V}.svg`), svg(W, H, b));
}

// ---------- Figura 2: O/E por localização e sexo, escala log
{
  const s = ler('oe_br_sexo_sitio.csv'), tot = ler('oe_br_sexo.csv');
  const ordem = ['Lung', 'Mesothelioma', 'Larynx', 'Ovary', 'Leukemia', 'Kidney', 'Nasopharynx'];
  const pt = { Lung: 'Pulmão', Mesothelioma: 'Mesotelioma', Larynx: 'Laringe', Ovary: 'Ovário', Leukemia: 'Leucemia', Kidney: 'Rim', Nasopharynx: 'Nasofaringe' };
  const get = (sexo, sit) => s.find(r => r.grupo === `${sexo}|${sit}`);
  const linhas = [['All seven sites', 'Masculino', tot.find(r => r.grupo === 'Masculino')], ['All seven sites', 'Feminino', tot.find(r => r.grupo === 'Feminino')]];
  for (const o of ordem) for (const sx of ['Masculino', 'Feminino']) { const r = get(sx, pt[o]); if (r) linhas.push([o, sx, r]); }
  const W = 1600, L = 360, R = 300, x0 = L, x1 = W - R, top = 80, gap = 74, H = top + 8.2 * gap * 2 / 2 + 230;
  const lmin = Math.log10(0.01), lmax = Math.log10(100), xs = v => x0 + (x1 - x0) * (Math.log10(Math.max(v, 0.01)) - lmin) / (lmax - lmin);
  let b = '';
  // legenda
  b += `<circle cx="${x0}" cy="45" r="10" fill="${C.blue}"/>` + t(x0 + 22, 54, 'Men') + `<rect x="${x0 + 120}" y="35" width="20" height="20" fill="${C.orange}"/>` + t(x0 + 152, 54, 'Women');
  const sitios = ['All seven sites', ...ordem];
  const yS = i => top + 40 + i * gap * 1.05;
  const bot = yS(sitios.length - 1) + 60;
  for (const v of [0.01, 0.1, 1, 10, 100]) b += `<line x1="${xs(v)}" x2="${xs(v)}" y1="${top}" y2="${bot}" stroke="${v === 1 ? C.axis : C.grid}" stroke-width="2"${v === 1 ? '' : ''}/>` + t(xs(v), bot + 38, v >= 1 ? br(v) : br(v, v < 0.1 ? 2 : 1), { anchor: 'middle', fill: C.txt2 });
  b += t((x0 + x1) / 2, bot + 88, 'Notified / expected (%)', { anchor: 'middle', fill: C.txt2 });
  sitios.forEach((sit, i) => {
    b += t(x0 - 24, yS(i) + 9, sit, { anchor: 'end', bold: i === 0 });
    if (i) b += `<line x1="40" x2="${W - 40}" y1="${yS(i) - gap * 0.52}" y2="${yS(i) - gap * 0.52}" stroke="${C.grid}" stroke-width="1"/>`;
  });
  for (const [sit, sx, r] of linhas) {
    const i = sitios.indexOf(sit), y = yS(i) + (sx === 'Masculino' ? -14 : 14), col = sx === 'Masculino' ? C.blue : C.orange;
    const v = +r.razao_pct, lo = +r.razao_li, hi = +r.razao_ls;
    const poucas = +r.notificados >= 1 && +r.notificados <= 4; // sem barra quando há de 1 a 4 notificações
    if (!poucas) b += `<line x1="${xs(lo)}" x2="${xs(hi)}" y1="${y}" y2="${y}" stroke="${col}" stroke-width="3"/>`;
    b += sx === 'Masculino' ? `<circle cx="${xs(v)}" cy="${y}" r="10" fill="${col}" stroke="#fff" stroke-width="2"/>` : `<rect x="${xs(v) - 10}" y="${y - 10}" width="20" height="20" fill="${col}" stroke="#fff" stroke-width="2"/>`;
    { const d = dr(v, hi); b += t(x1 + 20, y + 8, `${sx === 'Masculino' ? 'M' : 'W'} ${br(v, d)}${poucas ? "" : ` (${br(lo, d)}-${br(hi, d)})`}${cruz(+r.notificados)}`, { size: 24, fill: C.txt2 }); }
  }
  fs.writeFileSync(path.join(OUT, `Fig2_${V}.svg`), svg(W, bot + 120, b));
}

// ---------- Figura 3: grade de UF, O/E por período
{
  const d = ler('oe_uf_periodo.csv');
  const G = { RR: [0, 2], AP: [0, 4], AM: [1, 1], PA: [1, 3], MA: [1, 4], CE: [1, 5], RN: [1, 6], AC: [2, 0], RO: [2, 1], MT: [2, 2], TO: [2, 3], PI: [2, 4], PE: [2, 5], PB: [2, 6], MS: [3, 2], GO: [3, 3], DF: [3, 4], BA: [3, 5], AL: [3, 6], PR: [4, 2], SP: [4, 3], MG: [4, 4], ES: [4, 5], SE: [4, 6], SC: [5, 2], RJ: [5, 4], RS: [6, 2] };
  const bins = [[0.1, '#cce3fd', '< 0.10'], [0.5, '#84b9f3', '0.10-0.49'], [1, '#338ced', '0.50-0.99'], [2.5, '#1b64be', '1.00-2.49'], [Infinity, '#0e3d7e', '2.50 or more']];
  const cor = (o, r) => o === 0 ? [C.zero, C.txt] : (() => { const k = bins.find(b => r < b[0]); return [k[1], ['#cce3fd', '#84b9f3'].includes(k[1]) ? C.txt : '#ffffff']; })();
  const S = 96, g = 6, W = 1600, mapW = 7 * (S + g);
  let b = '';
  ['2007-2018', '2019-2023'].forEach((per, k) => {
    const ox = 40 + k * (mapW + 90), oy = 70;
    b += t(ox, oy - 20, per, { size: 30, bold: 1 });
    for (const [uf, [row, col]] of Object.entries(G)) {
      const r = d.find(x => x.grupo === `${uf}|${per}`); const o = +r.notificados, v = +r.razao_pct, hi = +r.razao_ls; const [fill, ink] = cor(o, v);
      const x = ox + col * (S + g), y = oy + row * (S + g);
      b += `<rect x="${x}" y="${y}" width="${S}" height="${S}" rx="6" fill="${fill}"/>` + t(x + S / 2, y + 42, uf, { anchor: 'middle', bold: 1, fill: ink, size: 26 }) + t(x + S / 2, y + 78, o === 0 ? '0' : br(v, dr(v, hi)) + cruz(o), { anchor: 'middle', fill: ink, size: 24 });
    }
  });
  const ly = 70 + 7 * (S + g) + 40;
  b += `<rect x="60" y="${ly}" width="40" height="40" rx="4" fill="${C.zero}"/>` + t(110, ly + 30, 'No notification');
  bins.forEach(([, c, lab], i) => { const x = 360 + i * 230; b += `<rect x="${x}" y="${ly}" width="40" height="40" rx="4" fill="${c}"/>` + t(x + 50, ly + 30, lab); });

  fs.writeFileSync(path.join(OUT, `Fig3_${V}.svg`), svg(W, ly + 70, b));
}
console.log('ok');
