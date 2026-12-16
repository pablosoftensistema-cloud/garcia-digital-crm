// Codificador de QR Code local (modo byte, correção de erro M, versões 1–10).
// Gerado no próprio sistema: nenhum dado (chave Pix, valor) sai para serviço
// externo de QR. Capacidade máxima: 213 bytes (versão 10-M), suficiente para
// o Pix copia e cola típico; acima disso retorna null e a tela mostra só o
// código copia e cola.

type VersionInfo = {
  total: number; // codewords totais
  ecPerBlock: number;
  groups: [number, number][]; // [quantidade de blocos, codewords de dados por bloco]
  align: number[];
  remainder: number;
};

const VERSIONS: (VersionInfo | null)[] = [
  null,
  { total: 26, ecPerBlock: 10, groups: [[1, 16]], align: [], remainder: 0 },
  { total: 44, ecPerBlock: 16, groups: [[1, 28]], align: [6, 18], remainder: 7 },
  { total: 70, ecPerBlock: 26, groups: [[1, 44]], align: [6, 22], remainder: 7 },
  { total: 100, ecPerBlock: 18, groups: [[2, 32]], align: [6, 26], remainder: 7 },
  { total: 134, ecPerBlock: 24, groups: [[2, 43]], align: [6, 30], remainder: 7 },
  { total: 172, ecPerBlock: 16, groups: [[4, 27]], align: [6, 34], remainder: 7 },
  { total: 196, ecPerBlock: 18, groups: [[4, 31]], align: [6, 22, 38], remainder: 0 },
  { total: 242, ecPerBlock: 22, groups: [[2, 38], [2, 39]], align: [6, 24, 42], remainder: 0 },
  { total: 292, ecPerBlock: 22, groups: [[3, 36], [2, 37]], align: [6, 26, 46], remainder: 0 },
  { total: 346, ecPerBlock: 26, groups: [[4, 43], [1, 44]], align: [6, 28, 50], remainder: 0 },
];

const dataCodewords = (v: VersionInfo) =>
  v.groups.reduce((s, [n, len]) => s + n * len, 0);

/** Capacidade em bytes do modo byte, nível M, para a versão. */
export function qrByteCapacity(version: number): number {
  const v = VERSIONS[version];
  if (!v) return 0;
  const countBits = version <= 9 ? 8 : 16;
  return Math.floor((dataCodewords(v) * 8 - 4 - countBits) / 8);
}

export const QR_MAX_BYTES = qrByteCapacity(10);

// ───────── Galois / Reed-Solomon ─────────
const GF_EXP = new Array<number>(512);
const GF_LOG = new Array<number>(256);
{
  let x = 1;
  for (let i = 0; i < 255; i++) {
    GF_EXP[i] = x;
    GF_LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i++) GF_EXP[i] = GF_EXP[i - 255];
}
const gfMul = (a: number, b: number) =>
  a === 0 || b === 0 ? 0 : GF_EXP[GF_LOG[a] + GF_LOG[b]];

function rsGenerator(degree: number): number[] {
  let poly = [1];
  for (let i = 0; i < degree; i++) {
    const next = new Array<number>(poly.length + 1).fill(0);
    for (let j = 0; j < poly.length; j++) {
      next[j] ^= gfMul(poly[j], GF_EXP[i]);
      next[j + 1] ^= poly[j];
    }
    poly = next;
  }
  return poly; // coeficientes do maior para o menor grau, sem o termo líder? ver rsRemainder
}

function rsRemainder(data: number[], gen: number[]): number[] {
  const degree = gen.length - 1;
  const result = new Array<number>(degree).fill(0);
  for (const byte of data) {
    const factor = byte ^ result.shift()!;
    result.push(0);
    for (let i = 0; i < degree; i++) {
      // gen está em ordem crescente de grau (gen[degree] = 1); usa os demais
      result[i] ^= gfMul(gen[degree - 1 - i], factor);
    }
  }
  return result;
}

// ───────── Bits de dados ─────────
function encodeDataCodewords(bytes: Uint8Array, version: number): number[] {
  const info = VERSIONS[version]!;
  const capacityBits = dataCodewords(info) * 8;
  const bits: number[] = [];
  const push = (value: number, length: number) => {
    for (let i = length - 1; i >= 0; i--) bits.push((value >>> i) & 1);
  };
  push(0b0100, 4); // modo byte
  push(bytes.length, version <= 9 ? 8 : 16);
  for (const b of bytes) push(b, 8);
  push(0, Math.min(4, capacityBits - bits.length)); // terminador
  while (bits.length % 8 !== 0) bits.push(0);
  const out: number[] = [];
  for (let i = 0; i < bits.length; i += 8) {
    out.push(bits.slice(i, i + 8).reduce((s, bit) => (s << 1) | bit, 0));
  }
  for (let pad = 0xec; out.length < dataCodewords(info); pad ^= 0xec ^ 0x11) {
    out.push(pad);
  }
  return out;
}

function interleaveWithEc(data: number[], version: number): number[] {
  const info = VERSIONS[version]!;
  const gen = rsGenerator(info.ecPerBlock);
  const blocks: { data: number[]; ec: number[] }[] = [];
  let offset = 0;
  for (const [count, len] of info.groups) {
    for (let i = 0; i < count; i++) {
      const block = data.slice(offset, offset + len);
      offset += len;
      blocks.push({ data: block, ec: rsRemainder(block, gen) });
    }
  }
  const out: number[] = [];
  const maxData = Math.max(...blocks.map((b) => b.data.length));
  for (let i = 0; i < maxData; i++) {
    for (const b of blocks) if (i < b.data.length) out.push(b.data[i]);
  }
  for (let i = 0; i < info.ecPerBlock; i++) {
    for (const b of blocks) out.push(b.ec[i]);
  }
  return out;
}

// ───────── Matriz ─────────
type Matrix = { size: number; dark: boolean[][]; isFunction: boolean[][] };

function blankMatrix(version: number): Matrix {
  const size = version * 4 + 17;
  return {
    size,
    dark: Array.from({ length: size }, () => new Array<boolean>(size).fill(false)),
    isFunction: Array.from({ length: size }, () => new Array<boolean>(size).fill(false)),
  };
}

function setFunction(m: Matrix, x: number, y: number, dark: boolean) {
  if (x >= 0 && x < m.size && y >= 0 && y < m.size) {
    m.dark[y][x] = dark;
    m.isFunction[y][x] = true;
  }
}

function drawFunctionPatterns(m: Matrix, version: number) {
  const { size } = m;
  // Temporização
  for (let i = 0; i < size; i++) {
    setFunction(m, 6, i, i % 2 === 0);
    setFunction(m, i, 6, i % 2 === 0);
  }
  // Localizadores (com separador)
  const finder = (cx: number, cy: number) => {
    for (let dy = -4; dy <= 4; dy++) {
      for (let dx = -4; dx <= 4; dx++) {
        const dist = Math.max(Math.abs(dx), Math.abs(dy));
        setFunction(m, cx + dx, cy + dy, dist !== 2 && dist !== 4);
      }
    }
  };
  finder(3, 3);
  finder(size - 4, 3);
  finder(3, size - 4);
  // Alinhamento
  const align = VERSIONS[version]!.align;
  for (let i = 0; i < align.length; i++) {
    for (let j = 0; j < align.length; j++) {
      const corner =
        (i === 0 && j === 0) ||
        (i === 0 && j === align.length - 1) ||
        (i === align.length - 1 && j === 0);
      if (corner) continue;
      const cx = align[j];
      const cy = align[i];
      for (let dy = -2; dy <= 2; dy++) {
        for (let dx = -2; dx <= 2; dx++) {
          setFunction(m, cx + dx, cy + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
        }
      }
    }
  }
  // Reserva de formato (valores reais entram depois da máscara)
  drawFormatBits(m, 0);
  // Informação de versão (7+)
  if (version >= 7) {
    let rem = version;
    for (let i = 0; i < 12; i++) rem = (rem << 1) ^ ((rem >>> 11) * 0x1f25);
    const bits = (version << 12) | rem;
    for (let i = 0; i < 18; i++) {
      const dark = ((bits >>> i) & 1) !== 0;
      setFunction(m, size - 11 + (i % 3), Math.floor(i / 3), dark);
      setFunction(m, Math.floor(i / 3), size - 11 + (i % 3), dark);
    }
  }
}

function drawFormatBits(m: Matrix, mask: number) {
  const { size } = m;
  const data = mask; // nível M = 00 nos 2 bits altos
  let rem = data;
  for (let i = 0; i < 10; i++) rem = (rem << 1) ^ ((rem >>> 9) * 0x537);
  const bits = ((data << 10) | rem) ^ 0x5412;
  const bit = (i: number) => ((bits >>> i) & 1) !== 0;
  for (let i = 0; i <= 5; i++) setFunction(m, 8, i, bit(i));
  setFunction(m, 8, 7, bit(6));
  setFunction(m, 8, 8, bit(7));
  setFunction(m, 7, 8, bit(8));
  for (let i = 9; i < 15; i++) setFunction(m, 14 - i, 8, bit(i));
  for (let i = 0; i < 8; i++) setFunction(m, size - 1 - i, 8, bit(i));
  for (let i = 8; i < 15; i++) setFunction(m, 8, size - 15 + i, bit(i));
  setFunction(m, 8, size - 8, true); // módulo escuro
}

function placeData(m: Matrix, codewords: number[], remainderBits: number) {
  const bits: number[] = [];
  for (const cw of codewords) {
    for (let i = 7; i >= 0; i--) bits.push((cw >>> i) & 1);
  }
  for (let i = 0; i < remainderBits; i++) bits.push(0);
  let idx = 0;
  for (let right = m.size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let vert = 0; vert < m.size; vert++) {
      for (let j = 0; j < 2; j++) {
        const x = right - j;
        const upward = ((right + 1) & 2) === 0;
        const y = upward ? m.size - 1 - vert : vert;
        if (!m.isFunction[y][x] && idx < bits.length) {
          m.dark[y][x] = bits[idx++] === 1;
        }
      }
    }
  }
}

const MASKS: ((x: number, y: number) => boolean)[] = [
  (x, y) => (x + y) % 2 === 0,
  (_x, y) => y % 2 === 0,
  (x) => x % 3 === 0,
  (x, y) => (x + y) % 3 === 0,
  (x, y) => (Math.floor(y / 2) + Math.floor(x / 3)) % 2 === 0,
  (x, y) => ((x * y) % 2) + ((x * y) % 3) === 0,
  (x, y) => (((x * y) % 2) + ((x * y) % 3)) % 2 === 0,
  (x, y) => (((x + y) % 2) + ((x * y) % 3)) % 2 === 0,
];

function applyMask(m: Matrix, mask: number) {
  for (let y = 0; y < m.size; y++) {
    for (let x = 0; x < m.size; x++) {
      if (!m.isFunction[y][x] && MASKS[mask](x, y)) m.dark[y][x] = !m.dark[y][x];
    }
  }
}

function penalty(m: Matrix): number {
  const { size, dark } = m;
  let score = 0;
  const runPenalty = (line: boolean[]) => {
    let s = 0;
    let run = 1;
    for (let i = 1; i <= line.length; i++) {
      if (i < line.length && line[i] === line[i - 1]) run++;
      else {
        if (run >= 5) s += run - 2; // 3 + (run - 5)
        run = 1;
      }
    }
    return s;
  };
  for (let y = 0; y < size; y++) {
    score += runPenalty(dark[y]);
    score += runPenalty(dark.map((row) => row[y]));
  }
  for (let y = 0; y < size - 1; y++) {
    for (let x = 0; x < size - 1; x++) {
      const c = dark[y][x];
      if (dark[y][x + 1] === c && dark[y + 1][x] === c && dark[y + 1][x + 1] === c) score += 3;
    }
  }
  const finderLike = [true, false, true, true, true, false, true, false, false, false, false];
  const finderLikeRev = [...finderLike].reverse();
  const matches = (line: boolean[], i: number, pat: boolean[]) =>
    pat.every((p, k) => line[i + k] === p);
  for (let y = 0; y < size; y++) {
    const col = dark.map((row) => row[y]);
    for (let i = 0; i + 11 <= size; i++) {
      if (matches(dark[y], i, finderLike) || matches(dark[y], i, finderLikeRev)) score += 40;
      if (matches(col, i, finderLike) || matches(col, i, finderLikeRev)) score += 40;
    }
  }
  const darkCount = dark.flat().filter(Boolean).length;
  const percent = (darkCount * 100) / (size * size);
  score += Math.floor(Math.abs(percent - 50) / 5) * 10;
  return score;
}

/**
 * Matriz do QR (true = módulo escuro), ou null se o texto passar da
 * capacidade local (213 bytes). Escolhe a menor versão que couber.
 */
export function qrMatrix(text: string): boolean[][] | null {
  const bytes = new TextEncoder().encode(text);
  let version = 0;
  for (let v = 1; v <= 10; v++) {
    if (bytes.length <= qrByteCapacity(v)) {
      version = v;
      break;
    }
  }
  if (!version) return null;

  const data = encodeDataCodewords(bytes, version);
  const codewords = interleaveWithEc(data, version);

  let best: Matrix | null = null;
  let bestScore = Infinity;
  for (let mask = 0; mask < 8; mask++) {
    const m = blankMatrix(version);
    drawFunctionPatterns(m, version);
    placeData(m, codewords, VERSIONS[version]!.remainder);
    applyMask(m, mask);
    drawFormatBits(m, mask);
    const s = penalty(m);
    if (s < bestScore) {
      bestScore = s;
      best = m;
    }
  }
  return best!.dark;
}

/** Caminho SVG (um path só) com os módulos escuros; inclua zona de silêncio no viewBox. */
export function qrSvgPath(matrix: boolean[][]): string {
  let d = "";
  for (let y = 0; y < matrix.length; y++) {
    for (let x = 0; x < matrix.length; x++) {
      if (matrix[y][x]) d += `M${x} ${y}h1v1h-1z`;
    }
  }
  return d;
}
