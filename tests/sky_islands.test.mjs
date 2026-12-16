import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { Script } from "node:vm";

const featuresDirectory = new URL(
  "../filters_data/modular_mc/terrain_generation/",
  import.meta.url,
);
const read = (path) => JSON.parse(readFileSync(new URL(path, featuresDirectory), "utf8"));
const feature = read("skylands/terrain/@namespace_conditional.feature.json")[
  "minecraft:conditional_list"
];
const gate = read("skylands/terrain/@namespace_column_gate.feature.json")[
  "minecraft:conditional_list"
];
const distribution = read("skylands/terrain/@namespace_scatter_column.feature.json")[
  "minecraft:scatter_feature"
].distribution;
const chunkScatter = read("skylands/terrain/@namespace_chunk_scatter.feature.json")[
  "minecraft:scatter_feature"
];
const chunkDistribution = chunkScatter.distribution;
const grassBlock = read("features/blocks/@namespace_grass_block.feature.json")[
  "minecraft:single_block_feature"
];
const STONE = "@namespace:@namespace_stone_block.feature";
const GRASS = "@namespace:@namespace_grass_block.feature";
const compile = ({ places_feature, condition }) => ({
  places_feature,
  script: new Script(`(function () { ${
    condition.includes("return ") ? condition : `return ${condition};`
  } })()`),
});
const conditions = feature.conditional_features.map(compile);
const gateConditions = gate.conditional_features.map(compile);

// Evaluate the JavaScript-compatible Molang subset used by these conditions.
function noiseContext(noise, y, warpNoise = 0, detailNoise = noise, fineNoise = noise) {
  return {
    t: {},
    v: {
      originx: 32, originy: y, originz: -16,
      worldx: 0, worldy: 0, worldz: 0,
    },
    q: {
      noise(x, z) {
        if (x === 32 * 0.002 && z === -16 * 0.002) return noise;
        if (x === 32 * 0.002 * 2 && z === -16 * 0.002 * 2) return detailNoise;
        if (x === 32 * 0.002 * 4 && z === -16 * 0.002 * 4) return fineNoise;
        assert.equal(x, 32 * 0.0008 + 100);
        assert.equal(z, -16 * 0.0008 + 100);
        return warpNoise;
      },
    },
    math: Math,
  };
}

function blockAt(noise, y, warpNoise = 0, detailNoise = noise, fineNoise = noise) {
  const context = noiseContext(noise, y, warpNoise, detailNoise, fineNoise);
  // The gate runs once per column and its variables persist into the per-voxel conditions.
  if (!gateConditions.some(({ script }) => script.runInNewContext(context))) return undefined;
  context.q.noise = () => assert.fail("voxel conditions must not recompute noise");
  for (const { places_feature, script } of conditions) {
    if (script.runInNewContext(context)) return places_feature;
  }
  return undefined;
}

function columnGatePlaces(noise, detailNoise, fineNoise) {
  const context = noiseContext(noise, 12, 0, detailNoise, fineNoise);
  return gateConditions.find(({ script }) => script.runInNewContext(context))?.places_feature;
}

test("voxel conditions only read the variables the gate leaves behind", () => {
  const context = noiseContext(1, 52);
  assert.equal(conditions.length, 2);
  assert.ok(gateConditions[0].script.runInNewContext(context));
  assert.equal(conditions[1].script.runInNewContext(context), true);
  context.v.bottom = 60;
  assert.equal(conditions[1].script.runInNewContext(context), false);
  context.v.originy = 4;
  context.v.bottom = 0;
  assert.equal(conditions[1].script.runInNewContext(context), true);
});

test("noise at or below 0.25 places no stone in either half", () => {
  for (const noise of [-1, 0, 0.249, 0.25]) {
    for (let y = 11; y <= 197; y++) {
      assert.equal(blockAt(noise, y), undefined);
    }
  }
});

test("origin coordinates select both stone halves even with stale world coordinates", () => {
  assert.equal(blockAt(0.75, 63), undefined);
  assert.equal(blockAt(0.75, 64), STONE);
  assert.equal(blockAt(0.75, 128), STONE);
  assert.equal(blockAt(0.75, 159), STONE);
  assert.equal(blockAt(0.75, 160), GRASS);
  assert.equal(blockAt(0.75, 161), undefined);
});

test("stone peaks extend twice as far below the mirror plane as above it", () => {
  for (const [noise, height] of [[0.2501, 0.0064], [0.375, 8], [0.75, 32], [1, 48]]) {
    for (let y = 11; y <= 197; y++) {
      const block = blockAt(noise, y);
      const inside = y >= 128 - height * 2 && y <= 128 + height;
      assert.equal(block !== undefined, inside);
      if (!inside) continue;
      assert.equal(block, y === Math.floor(128 + height) ? GRASS : STONE);
    }
  }
});

test("three octaves double frequency and halve amplitude, normalized by their weight sum", () => {
  for (const [base, detail, fine] of [
    [0.75, 0.375, 0.1875],
    [1, 0, 0],
    [0.5, 0.5, -1],
    [1, -1, -1],
    [0, 1, 1],
    [1, 1, 1],
  ]) {
    const n = (base + detail * 0.5 + fine * 0.25) / 1.75;
    const height = (n - 0.25) * 64;
    for (let y = 11; y <= 197; y++) {
      const inside = n > 0.25 && y <= 128 + height && y >= 128 - height * 2;
      assert.equal(blockAt(base, y, 0, detail, fine) !== undefined, inside);
    }
  }
});

test("vertical noise shifts both halves together without changing their thickness", () => {
  for (const [warpNoise, shift] of [[-1, -20], [-0.375, -7.5], [0, 0], [0.125, 2.5], [1, 20]]) {
    for (let y = 11; y <= 197; y++) {
      const block = blockAt(0.75, y, warpNoise);
      assert.equal(block !== undefined, y >= 64 + shift && y <= 160 + shift);
      assert.equal(block, blockAt(0.75, y - shift));
    }
  }
});

test("the nested grid actually reaches both mirrored extremes", () => {
  const [min, max] = distribution.y.extent;
  const width = max - min + 1;
  // Fixed grids count from zero; move their origin with the parent scatter.
  const positions = Array.from({ length: distribution.iterations }, (_, iteration) =>
    chunkDistribution.y + (iteration * distribution.y.step_size) % width,
  );
  for (const [warpNoise, bottom] of [[-1, 12], [0, 32], [1, 52]]) {
    const stonePositions = positions.filter(y => blockAt(1, y, warpNoise) !== undefined);
    assert.deepEqual(stonePositions, Array.from({ length: 145 }, (_, index) => bottom + index));
    assert.ok(positions.every(y => blockAt(0.25, y, warpNoise) === undefined));
  }
});

test("the column gate fires exactly when the heightmap noise exceeds the cutoff", () => {
  assert.equal(gateConditions.length, 1);
  assert.equal(chunkScatter.places_feature, "@namespace:@namespace_column_gate.feature");
  assert.equal(gate.conditional_features[0].places_feature, "@namespace:@namespace_scatter_column.feature");
  for (const [base, detail, fine] of [
    [-1, -1, -1], [0.25, 0.25, 0.25], [0.2499, 0.2499, 0.2499], [0.2501, 0.2501, 0.2501],
    [1, 0, 0], [0, 1, 1], [1, -1, -1], [0.5, 0.5, -1],
  ]) {
    const n = (base + detail * 0.5 + fine * 0.25) / 1.75;
    const placed = columnGatePlaces(base, detail, fine) !== undefined;
    assert.equal(placed, n > 0.25);
    // Columns the gate skips contain no blocks at any height.
    const solid = Array.from({ length: 187 }, (_, index) =>
      blockAt(base, 11 + index, 0, detail, fine) !== undefined).some(Boolean);
    assert.equal(solid, placed);
  }
});

test("the top block of every island column is grass and everything below is stone", () => {
  assert.equal(grassBlock.places_block, "minecraft:grass_block");
  // The terrain conditional only runs on air, so grass must not be limited to existing blocks.
  assert.equal(grassBlock.may_replace, undefined);
  for (const [noise, warpNoise] of [[1, -1], [0.75, 0], [0.75, 0.3125], [1, 1], [0.2501, -1]]) {
    const column = [];
    for (let y = 11; y <= 197; y++) {
      const block = blockAt(noise, y, warpNoise);
      if (block !== undefined) column.push([y, block]);
    }
    const top = column.at(-1)[0];
    for (const [y, block] of column) assert.equal(block, y === top ? GRASS : STONE);
  }
});
