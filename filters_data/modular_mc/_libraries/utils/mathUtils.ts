import type { Vector3 } from "@minecraft/server";

export { hash3D, toDegrees, toRadians } from "./mathPrimitives.ts";
/** @deprecated Import from minecraftUtils instead. */
export { chunkSeed } from "./minecraftUtils.ts";
/** @deprecated Import from vectorUtils instead. */
export { slerp } from "./vectorUtils.ts";

export function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}
export function fade(t: number): number {
  return t * t * t * (t * (t * 6 - 15) + 10);
}
export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}
export function hash2D(x: number, y: number): number {
  const dot = x * 127.1 + y * 311.7;
  const s = Math.sin(dot) * 43758.5453;
  return s - Math.floor(s);
}
export function randomInteger(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}
export function valueNoise2D(x: number, y: number, frequency: number = 1): number {
  x *= frequency;
  y *= frequency;
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const x1 = x0 + 1;
  const y1 = y0 + 1;
  const tx = x - x0;
  const ty = y - y0;
  const u = fade(tx);
  const v = fade(ty);
  const n00 = hash2D(x0, y0);
  const n10 = hash2D(x1, y0);
  const n01 = hash2D(x0, y1);
  const n11 = hash2D(x1, y1);
  const nx0 = lerp(n00, n10, u);
  const nx1 = lerp(n01, n11, u);
  return lerp(nx0, nx1, v);
}
/**
 * Blurs the z component of a square, row-major grid of vectors using a 3x3 box.
 * Returns the blurred grid as a 2D array.
 */
export function boxBlur(grid: Vector3[]): Vector3[][] {
  const gridSize = Math.sqrt(grid.length);

  function getNeighbors(x: number, z: number): Vector3[] {
    const neighbors: Vector3[] = [];
    for (let i = x - 1; i <= x + 1; i++) {
      for (let j = z - 1; j <= z + 1; j++) {
        if (i >= 0 && i < gridSize && j >= 0 && j < gridSize) {
          neighbors.push(grid[i * gridSize + j]);
        }
      }
    }
    return neighbors;
  }

  const modifiedGrid: Vector3[][] = [];
  for (let i = 0; i < gridSize; i++) {
    modifiedGrid.push([]);
    for (let j = 0; j < gridSize; j++) {
      modifiedGrid[i].push({ ...grid[i * gridSize + j] });
    }
  }
  for (let i = 0; i < gridSize; i++) {
    for (let j = 0; j < gridSize; j++) {
      const currentPixel = modifiedGrid[i][j];
      const neighbors = getNeighbors(i, j);
      let totalBrightness = 0;
      for (const neighbor of neighbors) {
        totalBrightness += neighbor.z;
      }
      currentPixel.z = totalBrightness / neighbors.length;
    }
  }
  return modifiedGrid;
}
export function randomChance(x: number = 0.5, y: number = 1): boolean {
  return Math.random() < x / y;
}
/**
 * Selects an entry proportionally to its positive weight.
 * Non-positive weights are ignored; returns undefined if none are positive.
 * Throws if a weight is not finite.
 */
export function weightedRandom<T extends { weight: number }>(entries: T[]): T | undefined {
  let maxWeight = 0;
  for (const entry of entries) {
    if (!Number.isFinite(entry.weight)) throw new RangeError("Weights must be finite numbers");
    maxWeight = Math.max(maxWeight, entry.weight);
  }
  if (maxWeight === 0) return undefined;
  let totalWeight = 0;
  for (const entry of entries) {
    if (entry.weight > 0) totalWeight += entry.weight / maxWeight;
  }
  const randomNumber = totalWeight * Math.random();
  let cumulativeWeight = 0;
  let lastPositive: T | undefined;
  for (const entry of entries) {
    if (entry.weight <= 0) continue;
    lastPositive = entry;
    cumulativeWeight += entry.weight / maxWeight;
    if (randomNumber < cumulativeWeight) {
      return entry;
    }
  }
  // Floating-point rounding can put the sample at the upper boundary.
  return lastPositive;
}
