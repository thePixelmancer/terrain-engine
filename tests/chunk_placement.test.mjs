import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { stripTypeScriptTypes } from "node:module";
import { runInNewContext } from "node:vm";

const source = readFileSync(
  new URL("../filters_data/modular_mc/terrain_generation/chunk_placement.ts", import.meta.url),
  "utf8",
);

function setup(properties = new Map(), featurePasses) {
  let onChunkLoad;
  const errors = [];
  const warnings = [];
  const jobs = [];
  const system = {
    runJob(generator) {
      jobs.push(generator);
      return jobs.length;
    },
  };
  const world = {
    afterEvents: { chunkLoad: { subscribe(callback) { onChunkLoad = callback; } } },
    getDynamicProperty(key) { return properties.get(key); },
    setDynamicProperty(key, value) { properties.set(key, value); },
  };
  const script = source.replace('import { system, world } from "@minecraft/server";', "");
  assert.notEqual(script, source);
  const configuredScript = featurePasses
    ? `${script}\nDIMENSION_FEATURE_PASSES["@namespace:astral"].splice(0, Infinity, ...testFeaturePasses);`
    : script;
  runInNewContext(stripTypeScriptTypes(configuredScript), {
    world,
    system,
    testFeaturePasses: featurePasses,
    console: {
      error(message) { errors.push(message); },
      warn(message) { warnings.push(message); },
    },
  });
  function runJobs() {
    while (jobs.length > 0) {
      const job = jobs.shift();
      while (!job.next().done) {}
    }
  }
  return { onChunkLoad, properties, errors, warnings, jobs, runJobs };
}

test("generates each astral chunk once, including across script reloads", () => {
  const state = setup();
  const placements = [];
  const dimension = {
    id: "@namespace:astral",
    placeFeature(id, position) {
      placements.push({ id, x: position.x, y: position.y, z: position.z });
      return true;
    },
  };

  state.onChunkLoad({ chunkX: -2, chunkZ: 3, dimension });
  state.onChunkLoad({ chunkX: -2, chunkZ: 3, dimension });
  state.onChunkLoad({ chunkX: 0, chunkZ: 3, dimension });
  state.onChunkLoad({ chunkX: 1, chunkZ: 1, dimension: { ...dimension, id: "minecraft:overworld" } });

  assert.equal(state.jobs.length, 3);
  assert.deepEqual(placements, []);
  assert.equal(state.properties.size, 0);
  state.runJobs();
  const reloaded = setup(state.properties);
  reloaded.onChunkLoad({ chunkX: -2, chunkZ: 3, dimension });
  reloaded.runJobs();

  assert.deepEqual(placements, [
    { id: "@namespace:@namespace_chunk_scatter.feature", x: -32, y: 0, z: 48 },
    { id: "@namespace:@namespace_tree_scatter.feature", x: -32, y: 0, z: 48 },
    { id: "@namespace:@namespace_chunk_scatter.feature", x: 0, y: 0, z: 48 },
    { id: "@namespace:@namespace_tree_scatter.feature", x: 0, y: 0, z: 48 },
  ]);
  assert.equal(state.properties.size, 2);
  assert.deepEqual(state.errors, []);
});

test("failed job placement is reported and retried rather than marked as generated", () => {
  const state = setup();
  let attempt = 0;
  const event = {
    chunkX: 5,
    chunkZ: -1,
    dimension: {
      id: "@namespace:astral",
      placeFeature() {
        attempt++;
        if (attempt === 1) throw new Error("placement failed");
        return true;
      },
    },
  };

  state.onChunkLoad(event);
  state.runJobs();
  assert.equal(state.properties.size, 0);
  assert.match(state.errors[0], /placement failed/);
  state.onChunkLoad(event);
  state.runJobs();
  assert.equal(state.properties.size, 1);
});

test("jobs mark empty island chunks as generated without retrying", () => {
  const state = setup();
  let placements = 0;
  const event = {
    chunkX: 2,
    chunkZ: 4,
    dimension: {
      id: "@namespace:astral",
      placeFeature() {
        placements++;
        return false;
      },
    },
  };
  state.onChunkLoad(event);
  state.onChunkLoad(event);
  state.runJobs();
  assert.equal(placements, 2);
  assert.equal(state.properties.size, 1);
  assert.deepEqual(state.errors, []);
  assert.deepEqual(state.warnings, []);
});

test("feature passes yield in order and suppress duplicate jobs until completion", () => {
  const passes = ["example:terrain", "example:surface", "example:decoration"];
  const state = setup(new Map(), passes);
  const placements = [];
  const event = {
    chunkX: -2,
    chunkZ: 3,
    dimension: {
      id: "@namespace:astral",
      placeFeature(id, position) {
        placements.push({ id, x: position.x, y: position.y, z: position.z });
        return true;
      },
    },
  };
  state.onChunkLoad(event);
  state.onChunkLoad(event);
  const job = state.jobs.shift();
  const duplicate = state.jobs.shift();

  for (const [index, id] of passes.entries()) {
    assert.equal(job.next().done, false);
    assert.equal(state.properties.size, 0);
    assert.deepEqual(placements[index], { id, x: -32, y: 0, z: 48 });
    assert.equal(placements.length, index + 1);
    if (index === 0) {
      assert.equal(duplicate.next().done, true);
      state.onChunkLoad(event);
      assert.equal(state.jobs.shift().next().done, true);
    }
  }
  assert.equal(job.next().done, true);
  assert.equal(state.properties.size, 1);
  assert.deepEqual(state.errors, []);
});

test("a failed later pass releases the chunk for retry without marking it complete", () => {
  const state = setup(new Map(), ["example:terrain", "example:surface"]);
  const placements = [];
  let failSurface = true;
  const event = {
    chunkX: 0,
    chunkZ: 0,
    dimension: {
      id: "@namespace:astral",
      placeFeature(id) {
        placements.push(id);
        if (id === "example:surface" && failSurface) throw new Error("surface failed");
        return true;
      },
    },
  };
  state.onChunkLoad(event);
  state.runJobs();
  assert.equal(state.properties.size, 0);
  assert.match(state.errors[0], /surface failed/);
  failSurface = false;
  state.onChunkLoad(event);
  state.runJobs();
  assert.deepEqual(placements, [
    "example:terrain", "example:surface", "example:terrain", "example:surface",
  ]);
  assert.equal(state.properties.size, 1);
});

test("each custom dimension runs its own passes and tracks generation separately", () => {
  const state = setup();
  const placements = [];
  const dimension = (id) => ({
    id,
    placeFeature(feature) {
      placements.push(`${id} ${feature}`);
      return true;
    },
  });

  state.onChunkLoad({ chunkX: 1, chunkZ: 1, dimension: dimension("@namespace:meteor") });
  state.onChunkLoad({ chunkX: 1, chunkZ: 1, dimension: dimension("@namespace:astral") });
  state.runJobs();

  assert.deepEqual(placements, [
    "@namespace:meteor @namespace:@namespace_meteor_chunk_scatter.feature",
    "@namespace:astral @namespace:@namespace_chunk_scatter.feature",
    "@namespace:astral @namespace:@namespace_tree_scatter.feature",
  ]);
  assert.equal(state.properties.size, 2);
});
