import { test } from "node:test";
import assert from "node:assert/strict";

import * as arrays from "../filters_data/modular_mc/_libraries/utils/arrayUtils.ts";
import * as strings from "../filters_data/modular_mc/_libraries/utils/stringUtils.ts";
import * as math from "../filters_data/modular_mc/_libraries/utils/mathUtils.ts";
import * as minecraft from "../filters_data/modular_mc/_libraries/utils/minecraftUtils.ts";
import * as vectors from "../filters_data/modular_mc/_libraries/utils/vectorUtils.ts";

test("chunk coordinates preserve axes and floor negative positions", () => {
  const position = { x: -1, y: 33, z: 64 };
  assert.deepEqual(minecraft.blockToChunkCoords(position), { x: -1, y: 2, z: 4 });
  assert.deepEqual(minecraft.blockToChunkCoords(position, 32), { x: -1, y: 1, z: 2 });
  assert.equal(minecraft.chunkSeed(position), math.hash3D(-1, 2, 4));
  assert.equal(math.chunkSeed, minecraft.chunkSeed);
});

test("plane intersections distinguish forward, backward and parallel rays", () => {
  const planeCenter = { x: 0, y: 5, z: 0 };
  const normal = { x: 0, y: 1, z: 0 };
  const start = { x: 1, y: 1, z: 2 };
  const hit = vectors.intersectPlane(start, { x: 0, y: 1, z: 0 }, planeCenter, normal);
  assert.deepEqual(hit.intersection3D, { x: 1, y: 5, z: 2 });
  assert.deepEqual(hit.relative2D, { x: 2, y: 1 });
  const angledHit = vectors.intersectPlane({ x: -3, y: 1, z: 2 }, { x: 1, y: 1, z: 0 }, planeCenter, { x: 0, y: 7, z: 0 });
  assert.ok(Math.abs(angledHit.relative2D.x - 2) < 1e-12);
  assert.ok(Math.abs(angledHit.relative2D.y - 1) < 1e-12);
  assert.deepEqual(vectors.intersectPlane(start, { x: 0, y: -1, z: 0 }, planeCenter, normal), {
    intersection3D: null,
    relative2D: null,
  });
  assert.equal(vectors.intersectPlane(start, { x: 1, y: 0, z: 0 }, planeCenter, normal), null);
  assert.throws(() => vectors.intersectPlane(start, vectors.zero(), planeCenter, normal), RangeError);
  assert.throws(() => vectors.intersectPlane(start, normal, planeCenter, vectors.zero()), RangeError);
});

test("moved utilities remain available at their former paths", () => {
  assert.equal(strings.shuffled, arrays.shuffled);
  assert.equal(math.slerp, vectors.slerp);
  const original = [1, 2, 3];
  const random = Math.random;
  try {
    Math.random = () => 0;
    assert.deepEqual(arrays.shuffled(original), [2, 3, 1]);
    assert.deepEqual(original, [1, 2, 3]);
  } finally {
    Math.random = random;
  }
  const midpoint = vectors.slerp({ x: 1, y: 0, z: 0 }, { x: 0, y: 1, z: 0 }, 0.5);
  assert.ok(Math.abs(midpoint.x - Math.SQRT1_2) < 1e-12);
  assert.ok(Math.abs(midpoint.y - Math.SQRT1_2) < 1e-12);
});

test("vector angles consistently use radians", () => {
  const vector = { x: 1, y: -2, z: 3 };
  assert.deepEqual(vectors.reflect(vector), vectors.flip(vector));
  assert.equal(math.toDegrees(Math.PI), 180);
  assert.equal(math.toRadians(180), Math.PI);
  assert.equal(vectors.yaw({ x: 1, y: 0, z: 0 }), Math.PI / 2);
  assert.equal(vectors.pitch({ x: 0, y: 1, z: 0 }), Math.PI / 2);
  const rotated = vectors.rotateVectorAroundAxis({ x: 1, y: 0, z: 0 }, { x: 0, y: 1, z: 0 }, Math.PI / 2);
  assert.ok(Math.abs(rotated.x) < 1e-12);
  assert.ok(Math.abs(rotated.z + 1) < 1e-12);
  const oldRandom = Math.random;
  try {
    Math.random = () => 0.5;
    const [withinCone] = vectors.coneVectors({ x: 0, y: 1, z: 0 }, Math.PI / 2, 1);
    assert.ok(Math.abs(vectors.angleBetween(withinCone, { x: 0, y: 1, z: 0 }) - Math.PI / 8) < 1e-12);
  } finally {
    Math.random = oldRandom;
  }
});

test("undefined zero-vector directions throw", () => {
  const zero = vectors.zero();
  const up = vectors.up();
  for (const operation of [
    () => vectors.normalize(zero),
    () => vectors.randomPerpendicular(zero),
    () => vectors.angleBetween(zero, up),
    () => vectors.cosineSimilarity(zero, up),
    () => vectors.slerp(up, zero, 0.5),
    () => vectors.yaw(zero),
    () => vectors.pitch(zero),
    () => vectors.projectToCone(zero, up, Math.PI / 4),
    () => vectors.isParallelToAxis(zero),
    () => vectors.areParallel(zero, up),
    () => vectors.snapToAxis(zero),
  ]) {
    assert.throws(operation, RangeError);
  }
  assert.throws(() => vectors.projectToCone(up, up, Math.PI / 4), RangeError);
  assert.deepEqual(vectors.projectToCone(up, up, 0), up);
  const perpendicular = vectors.randomPerpendicular(up);
  assert.ok(Math.abs(vectors.magnitude(perpendicular) - 1) < 1e-12);
  assert.ok(Math.abs(vectors.dot(perpendicular, up)) < 1e-12);
});

test("slerp handles coincident, opposite, and differently sized directions", () => {
  const start = { x: 2, y: 0, z: 0 };
  assert.deepEqual(vectors.slerp(start, { x: 4, y: 0, z: 0 }, 0.5), { x: 3, y: 0, z: 0 });
  const end = { x: -4, y: 0, z: 0 };
  const halfway = vectors.slerp(start, end, 0.5);
  assert.ok(Math.abs(vectors.magnitude(halfway) - 3) < 1e-12);
  assert.ok(Math.abs(vectors.dot(halfway, start)) < 1e-12);
  assert.deepEqual(vectors.slerp(start, end, 0), start);
  assert.deepEqual(vectors.slerp(start, end, 1), end);
  const nearOpposite = vectors.slerp({ x: 1, y: 0, z: 0 }, { x: -1, y: 1e-8, z: 0 }, 0.5);
  assert.ok(nearOpposite.y > 0.999999);
});

test("largest axis uses deterministic ties among the largest components", () => {
  assert.equal(vectors.biggestAxis({ x: 2, y: 0, z: -2 }), "x");
  assert.equal(vectors.biggestAxis({ x: 0, y: -3, z: 3 }), "y");
  assert.equal(vectors.biggestAxis({ x: 0, y: 0, z: 4 }), "z");
});

test("sphere coordinates are integer lattice points even for fractional inputs", () => {
  const points = vectors.generateSphereCoordinates({ x: 0.5, y: 0.5, z: 0.5 }, 1);
  assert.equal(points.length, 8);
  assert.ok(points.every((p) => [p.x, p.y, p.z].every((n) => n === 0 || n === 1)));
  assert.deepEqual(vectors.generateSphereCoordinates({ x: 1, y: 2, z: 3 }, 0), [{ x: 1, y: 2, z: 3 }]);
  assert.deepEqual(vectors.generateSphereCoordinates({ x: 0.5, y: 0.5, z: 0.5 }, 0), []);
  assert.throws(() => vectors.generateSphereCoordinates(vectors.zero(), -1), RangeError);
  assert.throws(() => vectors.generateSphereCoordinates(vectors.zero(), Infinity), RangeError);
});

test("weighted selection ignores non-positive entries and respects weight boundaries", () => {
  const entries = [
    { name: "zero", weight: 0 },
    { name: "negative", weight: -10 },
    { name: "first", weight: 1 },
    { name: "second", weight: 3 },
  ];
  const random = Math.random;
  try {
    Math.random = () => 0;
    assert.equal(math.weightedRandom(entries), entries[2]);
    Math.random = () => 0.25;
    assert.equal(math.weightedRandom(entries), entries[3]);
    Math.random = () => 0.9999999999999999;
    assert.equal(math.weightedRandom(entries), entries[3]);
    assert.equal(math.weightedRandom(entries.slice(0, 2)), undefined);
    assert.equal(math.weightedRandom([]), undefined);
    assert.equal(math.weightedRandom([{ weight: Number.MAX_VALUE }, { weight: Number.MAX_VALUE }]).weight, Number.MAX_VALUE);
    assert.throws(() => math.weightedRandom([{ weight: NaN }]), RangeError);
    assert.throws(() => math.weightedRandom([{ weight: Infinity }]), RangeError);
  } finally {
    Math.random = random;
  }
});
