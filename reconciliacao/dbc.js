// dbc.js  Lê arquivos .dbc do DATASUS (DBF comprimido com PKWare DCL implode).
// Porte do blast.c de Mark Adler (zlib/contrib/blast), domínio público de uso livre.
// Uso como módulo: const { dbcParaDbf, lerDbf } = require('./dbc');
const MAXBITS = 13;
function construir(rep) {
  const comp = [];
  for (const b of rep) { const len = b & 15; let n = (b >> 4) + 1; while (n--) comp.push(len); }
  const count = new Array(MAXBITS + 1).fill(0);
  for (const l of comp) count[l]++;
  const offs = new Array(MAXBITS + 1).fill(0);
  for (let l = 1; l < MAXBITS; l++) offs[l + 1] = offs[l] + count[l];
  const symbol = new Array(comp.length);
  comp.forEach((l, s) => { if (l) symbol[offs[l]++] = s; });
  return { count, symbol };
}
const LITLEN = [11, 124, 8, 7, 28, 7, 188, 13, 76, 4, 10, 8, 12, 10, 12, 10, 8, 23, 8,
  9, 7, 6, 7, 8, 7, 6, 55, 8, 23, 24, 12, 11, 7, 9, 11, 12, 6, 7, 22, 5,
  7, 24, 6, 11, 9, 6, 7, 22, 7, 11, 38, 7, 9, 8, 25, 11, 8, 11, 9, 12,
  8, 12, 5, 38, 5, 38, 5, 11, 7, 5, 6, 21, 6, 10, 53, 8, 7, 24, 10, 27,
  44, 253, 253, 253, 252, 252, 252, 13, 12, 45, 12, 45, 12, 61, 12, 45,
  44, 173];
const LENLEN = [2, 35, 36, 53, 38, 23];
const DISTLEN = [2, 20, 53, 230, 247, 151, 248];
const BASE = [3, 2, 4, 5, 6, 7, 8, 9, 10, 12, 16, 24, 40, 72, 136, 264];
const EXTRA = [0, 0, 0, 0, 0, 0, 0, 0, 1, 2, 3, 4, 5, 6, 7, 8];
const LITCODE = construir(LITLEN), LENCODE = construir(LENLEN), DISTCODE = construir(DISTLEN);

function explode(inp, pos0, tamanho) {
  let pos = pos0, bitbuf = 0, bitcnt = 0;
  const bits = need => {
    let val = bitbuf;
    while (bitcnt < need) { if (pos >= inp.length) throw new Error('fim da entrada'); val |= inp[pos++] << bitcnt; bitcnt += 8; }
    bitbuf = val >>> need; bitcnt -= need;
    return val & ((1 << need) - 1);
  };
  const decode = h => {
    let code = 0, first = 0, index = 0;
    for (let len = 1; len <= MAXBITS; len++) {
      code |= bits(1) ^ 1;
      const count = h.count[len];
      if (code < first + count) return h.symbol[index + (code - first)];
      index += count; first += count; first <<= 1; code <<= 1;
    }
    throw new Error('código inválido');
  };
  const lit = bits(8), dict = bits(8);
  if (lit > 1 || dict < 4 || dict > 6) throw new Error('cabeçalho implode inválido');
  let out = Buffer.allocUnsafe(tamanho || (1 << 24)), n = 0;
  const garante = k => { if (n + k > out.length) { const o = Buffer.allocUnsafe(Math.max(out.length * 2, n + k)); out.copy(o, 0, 0, n); out = o; } };
  for (;;) {
    if (bits(1)) {
      let sym = decode(LENCODE);
      const len = BASE[sym] + bits(EXTRA[sym]);
      if (len === 519) break;
      sym = len === 2 ? 2 : dict;
      let dist = decode(DISTCODE) << sym; dist += bits(sym); dist++;
      if (dist > n) throw new Error('distância além do início');
      garante(len);
      for (let i = 0; i < len; i++) { out[n] = out[n - dist]; n++; }
    } else {
      const sym = lit ? decode(LITCODE) : bits(8);
      garante(1); out[n++] = sym;
    }
  }
  return out.subarray(0, n);
}

// .dbc = cabeçalho do DBF sem compressão + 4 bytes de CRC + corpo comprimido
function dbcParaDbf(buf) {
  const hlen = buf.readUInt16LE(8);
  const n = buf.readUInt32LE(4), rlen = buf.readUInt16LE(10);
  const corpo = explode(buf, hlen + 4, n * rlen + 16);
  return Buffer.concat([buf.subarray(0, hlen), corpo]);
}

// Devolve { n, campos, ler(i, nome) } sem materializar todos os registros
function lerDbf(dbf) {
  const n = dbf.readUInt32LE(4), hlen = dbf.readUInt16LE(8), rlen = dbf.readUInt16LE(10);
  const campos = {}; let off = 1;
  for (let p = 32; dbf[p] !== 0x0d; p += 32) {
    const nome = dbf.toString('latin1', p, p + 11).replace(/\0.*$/, '').trim();
    const tam = dbf[p + 16]; campos[nome] = { off, tam }; off += tam;
  }
  const ler = (i, nome) => { const c = campos[nome]; const s = hlen + i * rlen + c.off; return dbf.toString('latin1', s, s + c.tam).trim(); };
  const apagado = i => dbf[hlen + i * rlen] === 0x2a;
  return { n, rlen, hlen, campos, ler, apagado, tamanhoEsperado: hlen + n * rlen };
}
module.exports = { dbcParaDbf, lerDbf, explode };
