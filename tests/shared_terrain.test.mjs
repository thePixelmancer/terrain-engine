import { test } from "node:test";
import assert from "node:assert/strict";
import { runInNewContext } from "node:vm";

const dir = "../filters_data/modular_mc/terrain_generation_coded";
const { MAP, BLOCKS } = await import(`${dir}/_map.ts`);
const { TERRAIN } = await import(`${dir}/terrain.js`);

const noise = (x, z) => Math.sin(x * 12.9898 + z * 78.233);
const math = {
  abs: Math.abs,
  floor: Math.floor,
  clamp: (value, min, max) => Math.max(min, Math.min(max, value)),
};
// The Molang subset used here is also valid JavaScript, so it can be executed directly.
const run = (code, v) =>
  runInNewContext(`(function () { ${code} })()`, { v, q: { noise }, math });

test("column sets an integer surface height within the extent and returns 1", () => {
  const { base_y, extent } = TERRAIN.settings;
  for (const [x, z] of [[0, 0], [123, -456], [-2048, 977], [5000, 5000]]) {
    const v = { originx: x, originz: z };
    assert.equal(run(`${TERRAIN.setup}${TERRAIN.column}`, v), 1);
    assert.ok(Number.isInteger(v.height));
    assert.ok(v.height >= base_y + extent[0] && v.height <= base_y + extent[1]);
  }
});

test("steps are plain Molang strings", () => {
  assert.equal(typeof TERRAIN.setup, "string");
  assert.equal(typeof TERRAIN.column, "string");
  assert.ok(TERRAIN.column.endsWith("return 1;"));
  assert.deepEqual(
    BLOCKS.map((b) => typeof b.condition),
    BLOCKS.map(() => "string"),
  );
});

test("each distinct block gets a generated feature and each rule a merged selection entry, in order", () => {
  const unique = [...new Map(BLOCKS.map((b) => [b.id, b])).values()];
  assert.deepEqual(
    BLOCKS.map((b) => b.name),
    TERRAIN.blocks.filter(({ places_block }) => typeof places_block === "string").map(({ places_block }) => places_block),
  );
  const entries = MAP.filter((e) => e.scope?.BLOCK);
  assert.deepEqual(
    entries.map((e) => [e.source.split("/").pop(), e.target.name ?? e.target, e.onConflict]),
    [
      ...unique.map((b) => ["@namespace_block.feature.json", `@namespace_${b.id}_block.feature.json`, undefined]),
      ...BLOCKS.map(() => ["@namespace_block_selection.feature.json", "BP/features/", "merge"]),
    ],
  );
});

test("first matching block condition decides the block at each depth", () => {
  const blockAt = (originy) =>
    BLOCKS.find((b) => run(`return ${b.condition};`, { height: 80, sea_y: 62, originy }))?.name;
  assert.equal(blockAt(81), undefined);
  assert.equal(blockAt(80), "minecraft:grass_block");
  for (const y of [79, 78, 77]) assert.equal(blockAt(y), "minecraft:dirt");
  assert.equal(blockAt(70), "minecraft:stone");
});
