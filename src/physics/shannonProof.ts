export type SymbolChar = 'A' | 'B' | 'C' | 'D';

export const SYMBOLS: SymbolChar[] = ['A', 'B', 'C', 'D'];
export const P_SKEW: [number, number, number, number] = [0.85, 0.10, 0.03, 0.02];
export const P_UNIFORM: [number, number, number, number] = [0.25, 0.25, 0.25, 0.25];

export interface ShannonParams {
  alpha: number; // 0 = skewed [0.85,0.10,0.03,0.02], 1 = uniform [0.25,0.25,0.25,0.25]
  snrDb: number; // Signal-to-noise ratio in dB for Shannon-Hartley
  autoSweep: boolean;
}

export interface StreamToken {
  id: number;
  symbol: SymbolChar;
  huffmanCode: string;
  fixedCode: string;
  phase: number; // 0..1 across conveyor
}

export interface ShannonCurvePoint {
  alpha: number;
  entropy: number;
  huffmanAvg: number;
}

export interface ShannonFrameState {
  alpha: number;
  snrDb: number;
  snrLinear: number;
  capacityPerHz: number; // C / B = log2(1 + SNR)
  probs: [number, number, number, number];
  surprisals: [number, number, number, number]; // -log2(p_i)
  codes: Record<SymbolChar, string>;
  entropy: number; // H(X) in bits/symbol
  huffmanAvg: number; // L_avg in bits/symbol
  savingsPct: number; // (2 - L_avg) / 2 * 100
  stream: StreamToken[];
  sampleChars: string;
  sampleHuffmanBits: string;
  sampleFixedBits: string;
  simTime: number;
}

interface HuffNode {
  prob: number;
  order: number;
  sym?: SymbolChar;
  left?: HuffNode;
  right?: HuffNode;
}

/**
 * Pure TypeScript Huffman tree builder (deterministic tie-breaking).
 */
export function buildHuffmanCodes(
  probs: readonly [number, number, number, number],
): Record<SymbolChar, string> {
  const queue: HuffNode[] = SYMBOLS.map((sym, idx) => ({
    prob: probs[idx],
    order: idx,
    sym,
  }));

  let nextOrder = SYMBOLS.length;
  while (queue.length > 1) {
    queue.sort((a, b) => (a.prob !== b.prob ? a.prob - b.prob : a.order - b.order));
    const left = queue.shift()!;
    const right = queue.shift()!;
    queue.push({
      prob: left.prob + right.prob,
      order: nextOrder++,
      left,
      right,
    });
  }

  const codes: Record<SymbolChar, string> = { A: '0', B: '10', C: '110', D: '111' };
  const assign = (node: HuffNode, prefix: string) => {
    if (node.sym) {
      codes[node.sym] = prefix.length > 0 ? prefix : '0';
      return;
    }
    if (node.left) assign(node.left, `${prefix}0`);
    if (node.right) assign(node.right, `${prefix}1`);
  };
  if (queue[0]) assign(queue[0], '');
  return codes;
}

export function computeEntropy(probs: readonly [number, number, number, number]): number {
  let h = 0;
  for (const p of probs) {
    if (p > 1e-12) h -= p * Math.log2(p);
  }
  return h;
}

export function interpolateProbs(alpha: number): [number, number, number, number] {
  const a = Math.max(0, Math.min(1, alpha));
  return [
    (1 - a) * P_SKEW[0] + a * P_UNIFORM[0],
    (1 - a) * P_SKEW[1] + a * P_UNIFORM[1],
    (1 - a) * P_SKEW[2] + a * P_UNIFORM[2],
    (1 - a) * P_SKEW[3] + a * P_UNIFORM[3],
  ];
}

export const SHANNON_CURVE: ShannonCurvePoint[] = Array.from({ length: 101 }, (_, i) => {
  const alpha = i / 100;
  const probs = interpolateProbs(alpha);
  const entropy = computeEntropy(probs);
  const codes = buildHuffmanCodes(probs);
  const huffmanAvg = SYMBOLS.reduce((acc, s, idx) => acc + probs[idx] * codes[s].length, 0);
  return { alpha, entropy, huffmanAvg };
});

const FIXED_MAP: Record<SymbolChar, string> = {
  A: '00',
  B: '01',
  C: '10',
  D: '11',
};

// Deterministic pseudo-random helper so the stream matches exact instantaneous probabilities
function pickSymbolFromUnit(u: number, probs: readonly [number, number, number, number]): SymbolChar {
  let cdf = 0;
  for (let i = 0; i < 4; i++) {
    cdf += probs[i];
    if (u <= cdf) return SYMBOLS[i];
  }
  return 'D';
}

function hashSlot(slotIndex: number): number {
  const x = Math.sin(slotIndex * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

export function computeShannonState(
  params: ShannonParams,
  simTime: number,
): ShannonFrameState {
  // Smooth cycle if autoSweep is enabled: sweep 0 -> 1 over 14s, hold 4s at H_max = 2.00
  let alpha = Math.max(0, Math.min(1, params.alpha));
  if (params.autoSweep) {
    const cycle = simTime % 18.0;
    if (cycle <= 14.0) {
      const t = cycle / 14.0;
      alpha = t * t * (3 - 2 * t);
    } else {
      alpha = 1.0;
    }
  }

  const probs = interpolateProbs(alpha);
  const surprisals: [number, number, number, number] = [
    -Math.log2(Math.max(1e-9, probs[0])),
    -Math.log2(Math.max(1e-9, probs[1])),
    -Math.log2(Math.max(1e-9, probs[2])),
    -Math.log2(Math.max(1e-9, probs[3])),
  ];
  const codes = buildHuffmanCodes(probs);
  const entropy = computeEntropy(probs);
  const huffmanAvg = SYMBOLS.reduce((acc, s, idx) => acc + probs[idx] * codes[s].length, 0);
  const savingsPct = ((2.0 - huffmanAvg) / 2.0) * 100;

  const snrDb = Math.max(0, Math.min(30, params.snrDb));
  const snrLinear = Math.pow(10, snrDb / 10);
  const capacityPerHz = Math.log2(1 + snrLinear);

  // Conveyor stream of 10 active slots advancing continuously
  const streamSpeed = 1.35;
  const shift = simTime * streamSpeed;
  const baseSlot = Math.floor(shift);
  const frac = shift - baseSlot;
  const SLOT_COUNT = 10;

  const stream: StreamToken[] = [];
  const chars: string[] = [];
  const huffBits: string[] = [];
  const fixedBits: string[] = [];

  for (let k = 0; k < SLOT_COUNT; k++) {
    const slotId = baseSlot + k;
    const sym = pickSymbolFromUnit(hashSlot(slotId), probs);
    const hCode = codes[sym];
    const fCode = FIXED_MAP[sym];
    const phase = (k - frac + 0.5) / SLOT_COUNT;
    if (phase >= 0 && phase <= 1) {
      stream.push({
        id: slotId,
        symbol: sym,
        huffmanCode: hCode,
        fixedCode: fCode,
        phase,
      });
    }
    chars.push(sym);
    huffBits.push(hCode);
    fixedBits.push(fCode);
  }

  return {
    alpha,
    snrDb,
    snrLinear,
    capacityPerHz,
    probs,
    surprisals,
    codes,
    entropy,
    huffmanAvg,
    savingsPct,
    stream,
    sampleChars: chars.join(' '),
    sampleHuffmanBits: huffBits.join(' '),
    sampleFixedBits: fixedBits.join(' '),
    simTime,
  };
}
