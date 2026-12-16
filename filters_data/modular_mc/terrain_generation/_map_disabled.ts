export const MAP = [
  { source: "**/*.feature.json", target: "BP/features/" },
  { source: "**/*.feature_rule.json", target: "BP/feature_rules/" },
];
export const SCRIPTS = ["./dimension.ts", "./chunk_placement.ts"];
/* ------------------------------------------------------------------------------------ */
export interface FractalNoiseParams {
  octaves: number; // how many q.noise() calls
  scale: number; // base feature size in blocks
  persistence?: number; // amplitude multiplier per octave (default 0.5)
  lacunarity?: number; // frequency multiplier per octave (default 2)
  x?: string; // Molang for the x position
  z?: string; // Molang for the z position
}

export function fractalNoise(p: FractalNoiseParams) {
  const { octaves, scale, persistence = 0.5, lacunarity = 2, x = "v.originx", z = "v.originz" } = p;

  let amp = 1;
  let freq = 1 / scale;
  let total = 0;
  const terms: string[] = [];

  for (let i = 0; i < octaves; i++) {
    const off = i * 173; // different offset per octave so layers don't line up
    terms.push(`${amp} * q.noise((${x} + ${off}) * ${freq}, (${z} + ${off}) * ${freq})`);
    total += amp;
    amp *= persistence;
    freq *= lacunarity;
  }

  return `(${terms.join(" + ")}) / ${total}`;
}
