import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { Script } from "node:vm";

const terrain = new URL(
  "../filters_data/modular_mc/terrain_generation/meteors/terrain/",
  import.meta.url,
);
const read = (name) => JSON.parse(readFileSync(new URL(name, terrain), "utf8"));
const chunk = read("@namespace_meteor_chunk_scatter.feature.json")["minecraft:scatter_feature"];
const column = read("@namespace_meteor_scatter_column.feature.json")["minecraft:scatter_feature"];
const conditions = read("@namespace_meteor_conditional.feature.json")[
  "minecraft:conditional_list"
].conditional_features.map(({ condition }) => new Script(`(function () { ${
  condition.includes("return ") ? condition : `return ${condition};`
} })()`));

// Evaluates both conditions at a block, with flat noise unless overridden.
function evaluate(x, y, z, noise = () => 0) {
  const context = { v: { originx: x, originy: y, originz: z }, q: { noise }, math: Math };
  conditions[0].runInNewContext(context);
  return { solid: Boolean(conditions[1].runInNewContext(context)), v: context.v };
}

test("the column spans the full -64 to 319 world height", () => {
  const top = column.distribution.y;
  assert.equal(chunk.distribution.y, -64);
  assert.equal(column.distribution.iterations, 384);
  assert.deepEqual(top.extent, [0, 383]);
  assert.equal(chunk.distribution.y + top.extent[1], 319);
});

test("meteors are spherical, vary in size, and stay inside their cells", () => {
  let found = 0;
  let largest = 0;
  for (let cx = 0; cx < 6 && found < 6; cx++) {
    for (let cz = 0; cz < 6 && found < 6; cz++) {
      const probe = evaluate(cx * 64 + 32, 64, cz * 64 + 32).v;
      if (probe.r5 >= probe.fill) continue;
      found++;
      const radius = probe.rad * 64;
      largest = Math.max(largest, radius);
      assert.ok(radius >= 4 && radius <= 32);
      const center = [
        probe.cx * 64 + (probe.margin + probe.r1 * (1 - 2 * probe.margin)) * 64,
        probe.cy * 64 + (probe.margin + probe.r2 * (1 - 2 * probe.margin)) * 64,
        probe.cz * 64 + (probe.margin + probe.r3 * (1 - 2 * probe.margin)) * 64,
      ];
      assert.equal(evaluate(...center.map(Math.floor)).solid, true);
      assert.equal(evaluate(center[0] + radius + 2, center[1], center[2]).solid, false);
      assert.equal(evaluate(center[0], center[1] - radius - 2, center[2]).solid, false);
    }
  }
  assert.equal(found, 6);
  assert.ok(largest > 4);
});

test("only about the fill fraction of cells contain a meteor", () => {
  let filled = 0;
  const cells = 2000;
  for (let i = 0; i < cells; i++) {
    const { v } = evaluate((i % 50) * 64, Math.floor(i / 50) * 64 - 64, 0);
    if (v.r5 < v.fill) filled++;
  }
  assert.ok(Math.abs(filled / cells - 0.5) < 0.05, `${filled / cells}`);
});

test("noise lumps the surface beyond a perfect sphere", () => {
  let cell;
  for (let i = 0; i < 400 && cell === undefined; i++) {
    const v = evaluate(i * 64, 0, 0).v;
    if (v.r5 < v.fill) cell = i;
  }
  const v = evaluate(cell * 64 + 32, 32, 32).v;
  const center = [v.cx, v.cy, v.cz].map((c, i) => c * 64 + 64 * (
    v.margin + [v.r1, v.r2, v.r3][i] * (1 - 2 * v.margin)
  ));
  const edge = [center[0] + v.rad * 64 * 0.95, center[1], center[2]];
  assert.equal(evaluate(...edge).solid, true);
  assert.equal(evaluate(...edge, () => 1).solid, false);
});
