/**
 * Minimal self-contained QR Code generator (Byte mode, ECC-L, Versions 1-4).
 * Zero external dependencies. Produces an SVG string for crisp rendering at any DPI.
 */

const GF_EXP = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);
(() => {
  let x = 1;
  for (let i = 0; i < 255; i++) {
    GF_EXP[i] = x;
    GF_LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i++) {
    GF_EXP[i] = GF_EXP[i - 255];
  }
})();

function gfMul(a, b) {
  if (a === 0 || b === 0) return 0;
  return GF_EXP[GF_LOG[a] + GF_LOG[b]];
}

function rsGeneratorPoly(degree) {
  let poly = [1];
  for (let i = 0; i < degree; i++) {
    const next = new Array(poly.length + 1).fill(0);
    const factor = GF_EXP[i];
    for (let j = 0; j < poly.length; j++) {
      next[j] ^= poly[j];
      next[j + 1] ^= gfMul(poly[j], factor);
    }
    poly = next;
  }
  return poly;
}

function rsCompute(data, ecCount) {
  const gen = rsGeneratorPoly(ecCount);
  const res = new Uint8Array(data.length + ecCount);
  res.set(data);
  for (let i = 0; i < data.length; i++) {
    const coef = res[i];
    if (coef !== 0) {
      for (let j = 0; j < gen.length; j++) {
        res[i + j] ^= gfMul(gen[j], coef);
      }
    }
  }
  return res.slice(data.length);
}

// Version specs for ECC-L (1..4): [size, dataBytes, ecBytes, alignmentPos]
const VERSIONS = [
  null,
  { size: 21, dataBytes: 19, ecBytes: 7, align: [] },
  { size: 25, dataBytes: 34, ecBytes: 10, align: [6, 18] },
  { size: 29, dataBytes: 55, ecBytes: 15, align: [6, 22] },
  { size: 33, dataBytes: 80, ecBytes: 20, align: [6, 26] }
];

function encodeData(text) {
  const bytes = new TextEncoder().encode(text);
  let ver = 1;
  while (ver <= 4 && bytes.length + 2 > VERSIONS[ver].dataBytes) {
    ver++;
  }
  if (ver > 4) ver = 4;
  const spec = VERSIONS[ver];
  const bits = [];
  const pushBits = (val, len) => {
    for (let i = len - 1; i >= 0; i--) {
      bits.push((val >> i) & 1);
    }
  };

  pushBits(0b0100, 4); // Byte mode
  pushBits(Math.min(bytes.length, spec.dataBytes - 2), 8);
  for (let i = 0; i < Math.min(bytes.length, spec.dataBytes - 2); i++) {
    pushBits(bytes[i], 8);
  }
  pushBits(0, 4); // Terminator
  while (bits.length % 8 !== 0) bits.push(0);

  const codewords = [];
  for (let i = 0; i < bits.length; i += 8) {
    let b = 0;
    for (let j = 0; j < 8; j++) b = (b << 1) | bits[i + j];
    codewords.push(b);
  }
  const pad = [0xec, 0x11];
  let padIdx = 0;
  while (codewords.length < spec.dataBytes) {
    codewords.push(pad[padIdx++ % 2]);
  }

  const dataArr = new Uint8Array(codewords);
  const ecArr = rsCompute(dataArr, spec.ecBytes);
  const allBytes = new Uint8Array(dataArr.length + ecArr.length);
  allBytes.set(dataArr);
  allBytes.set(ecArr, dataArr.length);

  return { ver, spec, allBytes };
}

function buildMatrix(ver, spec, allBytes) {
  const n = spec.size;
  const mod = Array.from({ length: n }, () => new Int8Array(n).fill(-1));
  const isFunc = Array.from({ length: n }, () => new Uint8Array(n));

  const setFunc = (r, c, val) => {
    if (r >= 0 && r < n && c >= 0 && c < n) {
      mod[r][c] = val ? 1 : 0;
      isFunc[r][c] = 1;
    }
  };

  const drawFinder = (r0, c0) => {
    for (let dr = -1; dr <= 7; dr++) {
      for (let dc = -1; dc <= 7; dc++) {
        const r = r0 + dr;
        const c = c0 + dc;
        if (r < 0 || r >= n || c < 0 || c >= n) continue;
        const inside = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6;
        const border = dr === 0 || dr === 6 || dc === 0 || dc === 6;
        const center = dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4;
        setFunc(r, c, inside && (border || center));
      }
    }
  };

  drawFinder(0, 0);
  drawFinder(0, n - 7);
  drawFinder(n - 7, 0);

  // Timing patterns
  for (let i = 8; i < n - 8; i++) {
    setFunc(6, i, i % 2 === 0);
    setFunc(i, 6, i % 2 === 0);
  }

  // Alignment pattern (ver >= 2)
  if (spec.align.length >= 2) {
    const pos = spec.align[1];
    for (let dr = -2; dr <= 2; dr++) {
      for (let dc = -2; dc <= 2; dc++) {
        const val = Math.abs(dr) === 2 || Math.abs(dc) === 2 || (dr === 0 && dc === 0);
        setFunc(pos + dr, pos + dc, val);
      }
    }
  }

  // Dark module & reserve format info
  setFunc(n - 8, 8, 1);
  for (let i = 0; i < 9; i++) {
    if (i !== 6) {
      isFunc[8][i] = 1;
      isFunc[i][8] = 1;
    }
  }
  for (let i = 0; i < 8; i++) {
    isFunc[8][n - 1 - i] = 1;
    if (i < 7) isFunc[n - 1 - i][8] = 1;
  }

  // Place data bits (mask 0: (r + c) % 2 === 0)
  let bitIdx = 0;
  const totalBits = allBytes.length * 8;
  let up = true;
  for (let col = n - 1; col > 0; col -= 2) {
    if (col === 6) col--;
    for (let i = 0; i < n; i++) {
      const r = up ? n - 1 - i : i;
      for (let dc = 0; dc < 2; dc++) {
        const c = col - dc;
        if (isFunc[r][c]) continue;
        let bit = 0;
        if (bitIdx < totalBits) {
          bit = (allBytes[bitIdx >> 3] >> (7 - (bitIdx & 7))) & 1;
          bitIdx++;
        }
        if ((r + c) % 2 === 0) bit ^= 1;
        mod[r][c] = bit;
      }
    }
    up = !up;
  }

  // Format info for ECC-L (01) + Mask 0 (000) => 111011111000100
  const fmt = 0b111011111000100;
  for (let i = 0; i < 15; i++) {
    const bit = (fmt >> i) & 1;
    if (i < 6) mod[8][i] = bit;
    else if (i < 8) mod[8][i + 1] = bit;
    else mod[8][n - 15 + i] = bit;

    if (i < 8) mod[n - 1 - i][8] = bit;
    else if (i < 9) mod[15 - i][8] = bit;
    else mod[14 - i][8] = bit;
  }

  return mod;
}

/**
 * Generate an inline SVG string for the given QR payload.
 */
export function generateQrSvg(text, { dark = "#070B16", light = "#F8FAFC" } = {}) {
  const { ver, spec, allBytes } = encodeData(text);
  const matrix = buildMatrix(ver, spec, allBytes);
  const n = matrix.length;
  const pad = 2;
  const total = n + pad * 2;

  let paths = "";
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      if (matrix[r][c] === 1) {
        paths += `M${c + pad},${r + pad}h1v1h-1z`;
      }
    }
  }

  return `<svg viewBox="0 0 ${total} ${total}" xmlns="http://www.w3.org/2000/svg" shape-rendering="crispEdges" role="img" aria-label="QR-Code für ${text}">
    <rect width="${total}" height="${total}" rx="2" fill="${light}"/>
    <path d="${paths}" fill="${dark}"/>
  </svg>`;
}
