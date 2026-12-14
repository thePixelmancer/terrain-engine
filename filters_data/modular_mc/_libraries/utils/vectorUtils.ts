import type { Vector2, Vector3 } from "@minecraft/server";

export type Axis = "x" | "y" | "z";
export type AxisPlane = "xz" | "xy" | "yz";

export interface PlaneIntersection {
  intersection3D: Vector3 | null;
  relative2D: Vector2 | null;
}

/**
 * Returns a zero vector {x: 0, y: 0, z: 0}.
 */
export function zero(): Vector3 {
  return { x: 0, y: 0, z: 0 };
}
/**
 * Returns a unit vector pointing south (positive Z axis).
 */
export function south(): Vector3 {
  return { x: 0, y: 0, z: 1 };
}
/**
 * Returns a unit vector pointing north (negative Z axis).
 */
export function north(): Vector3 {
  return { x: 0, y: 0, z: -1 };
}
/**
 * Returns a unit vector pointing east (positive X axis).
 */
export function east(): Vector3 {
  return { x: 1, y: 0, z: 0 };
}
/**
 * Returns a unit vector pointing west (negative X axis).
 */
export function west(): Vector3 {
  return { x: -1, y: 0, z: 0 };
}
/**
 * Returns a unit vector pointing up (positive Y axis).
 */
export function up(): Vector3 {
  return { x: 0, y: 1, z: 0 };
}
/**
 * Returns a unit vector pointing down (negative Y axis).
 */
export function down(): Vector3 {
  return { x: 0, y: -1, z: 0 };
}
/**
 * Calculates the Euclidean distance between two 3D vectors.
 */
export function distance(vector1: Vector3, vector2: Vector3): number {
  const dx = vector1.x - vector2.x;
  const dy = vector1.y - vector2.y;
  const dz = vector1.z - vector2.z;
  return Math.hypot(dx, dy, dz);
}
/**
 * Scales a vector by a scalar value.
 */
export function scale(vector: Vector3, scalar: number): Vector3 {
  return {
    x: vector.x * scalar,
    y: vector.y * scalar,
    z: vector.z * scalar,
  };
}
/**
 * Calculates the dot product of two vectors.
 */
export function dot(vector1: Vector3, vector2: Vector3): number {
  return vector1.x * vector2.x + vector1.y * vector2.y + vector1.z * vector2.z;
}
/**
 * Calculates the cosine similarity between two nonzero vectors.
 */
export function cosineSimilarity(v1: Vector3, v2: Vector3): number {
  return Math.max(-1, Math.min(1, dot(normalize(v1), normalize(v2))));
}
/**
 * Calculates the distance between two vectors in the XZ plane.
 */
export function distanceXZ(v1: Vector3, v2: Vector3): number {
  const dx = v1.x - v2.x;
  const dz = v1.z - v2.z;
  return Math.hypot(dx, dz);
}
/**
 * Generates a random unit vector in 3D space.
 */
export function random(): Vector3 {
  const y = Math.random() * 2 - 1;
  const angle = Math.random() * 2 * Math.PI;
  const horizontal = Math.sqrt(Math.max(0, 1 - y * y));
  return { x: horizontal * Math.cos(angle), y, z: horizontal * Math.sin(angle) };
}
/**
 * Calculates the cross product of two vectors.
 */
export function cross(vector1: Vector3, vector2: Vector3): Vector3 {
  return {
    x: vector1.y * vector2.z - vector1.z * vector2.y,
    y: vector1.z * vector2.x - vector1.x * vector2.z,
    z: vector1.x * vector2.y - vector1.y * vector2.x,
  };
}
/**
 * Adds two vectors together.
 */
export function add(vector1: Vector3, vector2: Vector3): Vector3 {
  return {
    x: vector1.x + vector2.x,
    y: vector1.y + vector2.y,
    z: vector1.z + vector2.z,
  };
}
/**
 * Subtracts vector2 from vector1.
 */
export function subtract(vector1: Vector3, vector2: Vector3): Vector3 {
  return {
    x: vector1.x - vector2.x,
    y: vector1.y - vector2.y,
    z: vector1.z - vector2.z,
  };
}
/**
 * Returns the magnitude (length) of a vector.
 */
export function magnitude(v: Vector3): number {
  return Math.hypot(v.x, v.y, v.z);
}
/**
 * Normalizes a vector to unit length. Throws for zero or non-finite vectors.
 */
export function normalize(vector: Vector3): Vector3 {
  const length = magnitude(vector);
  if (length === 0 || !Number.isFinite(length)) {
    throw new RangeError("Cannot normalize a zero or non-finite vector");
  }
  return {
    x: vector.x / length,
    y: vector.y / length,
    z: vector.z / length,
  };
}

function perpendicularUnit(vector: Vector3): Vector3 {
  const x = Math.abs(vector.x);
  const y = Math.abs(vector.y);
  const z = Math.abs(vector.z);
  const reference = x <= y && x <= z ? east() : y <= z ? up() : south();
  return normalize(cross(reference, vector));
}
/**
 * Reflects a vector (negates all components).
 */
export function reflect(vector: Vector3): Vector3 {
  return flip(vector);
}
/**
 * Projects a vector onto the XZ plane (sets y to 0).
 */
export function projectOntoFloor(vector: Vector3): Vector3 {
  return {
    x: vector.x,
    y: 0,
    z: vector.z,
  };
}
/**
 * Offsets a location by a normalized vector scaled by an amount.
 */
export function offset(location: Vector3, offsetVector: Vector3, amount: number): Vector3 {
  const normalizedVector = normalize(offsetVector);
  return {
    x: location.x + normalizedVector.x * amount,
    y: location.y + normalizedVector.y * amount,
    z: location.z + normalizedVector.z * amount,
  };
}
/**
 * Offsets a location relative to a view direction and offset vector.
 */
export function localToWorld(playerPosition: Vector3, viewDirection: Vector3, offset: Vector3): Vector3 {
  const globalUp: Vector3 = { x: 0, y: 1, z: 0 };
  const right = normalize(cross(globalUp, viewDirection)); // Right vector from the view direction and global up vector
  const localUp = normalize(cross(viewDirection, right)); // Local up vector from the view direction and right vector

  return {
    x: playerPosition.x + right.x * offset.x + localUp.x * offset.y + viewDirection.x * offset.z,
    y: playerPosition.y + right.y * offset.x + localUp.y * offset.y + viewDirection.y * offset.z,
    z: playerPosition.z + right.z * offset.x + localUp.z * offset.y + viewDirection.z * offset.z,
  };
}
/**
 * Flips a vector (scales by -1).
 */
export function flip(vector: Vector3): Vector3 {
  return scale(vector, -1);
}
/**
 * Calculates the normal vector of a plane defined by three points.
 */
export function planeNormal(pointA: Vector3, pointB: Vector3, pointC: Vector3): Vector3 {
  const vectorAB = subtract(pointB, pointA);
  const vectorAC = subtract(pointC, pointA);
  return normalize(cross(vectorAB, vectorAC));
}
/**
 * Finds the intersection of a ray and a plane in 3D space.
 * Returns null when the ray is parallel to the plane.
 * The 2D coordinates use an orthonormal basis determined by the plane normal:
 * its x axis is cross(reference, normal), where reference is the least-aligned
 * world axis (ties prefer X, then Y, then Z); its y axis is cross(normal, x).
 * Throws when the direction or normal is zero or non-finite.
 */
export function intersectPlane(
  lineStart: Vector3,
  lineDirection: Vector3,
  planeCenter: Vector3,
  planeNormal: Vector3
): PlaneIntersection | null {
  const direction = normalize(lineDirection);
  const normal = normalize(planeNormal);
  const denominator = dot(direction, normal);
  if (Math.abs(denominator) < 1e-6) return null; // No intersection (the vector is parallel to the plane)

  const t = dot(subtract(planeCenter, lineStart), normal) / denominator;
  if (t < 0) {
    return {
      intersection3D: null,
      relative2D: null,
    }; // No valid intersection
  }

  const intersection3D: Vector3 = {
    x: lineStart.x + t * direction.x,
    y: lineStart.y + t * direction.y,
    z: lineStart.z + t * direction.z,
  };

  const intersectionVector = subtract(intersection3D, planeCenter);
  const basisX = perpendicularUnit(normal);
  const basisY = cross(normal, basisX);
  const relative2D: Vector2 = {
    x: dot(intersectionVector, basisX),
    y: dot(intersectionVector, basisY),
  };

  return { intersection3D, relative2D };
}
/**
 * Calculates the angle (in radians) between two nonzero vectors.
 */
export function angleBetween(vector1: Vector3, vector2: Vector3): number {
  return Math.acos(cosineSimilarity(vector1, vector2));
}
/**
 * Interpolates directions on the unit sphere and magnitudes linearly.
 * Opposite directions use a deterministic perpendicular axis.
 * Throws if either vector has zero or non-finite magnitude.
 */
export function slerp(p0: Vector3, p1: Vector3, t: number): Vector3 {
  const start = normalize(p0);
  const end = normalize(p1);
  if (t === 0) return { ...p0 };
  if (t === 1) return { ...p1 };

  const cosine = Math.max(-1, Math.min(1, dot(start, end)));
  const perpendicular = cross(start, end);
  const sine = magnitude(perpendicular);
  const length = magnitude(p0) * (1 - t) + magnitude(p1) * t;
  if (sine === 0 && cosine >= 0) return scale(start, length);

  const tangent = sine === 0 ? perpendicularUnit(start) : normalize(cross(perpendicular, start));
  const angle = Math.atan2(sine, cosine) * t;
  return scale(add(scale(start, Math.cos(angle)), scale(tangent, Math.sin(angle))), length);
}
/**
 * Calculates the yaw (rotation around Y axis) in radians from a nonzero vector.
 */
export function yaw(vector: Vector3): number {
  const direction = normalize(vector);
  return Math.atan2(direction.x, direction.z);
}
/**
 * Calculates the pitch (rotation up/down) in radians from a nonzero vector.
 */
export function pitch(vector: Vector3): number {
  return Math.asin(Math.max(-1, Math.min(1, normalize(vector).y)));
}
/**
 * Sets the magnitude (length) of a vector to a given value.
 */
export function setMagnitude(vector: Vector3, magnitude: number): Vector3 {
  return scale(normalize(vector), magnitude);
}
/**
 * Checks if two vectors are equal (all components match).
 */
export function areEqual(vec1: Vector3, vec2: Vector3): boolean {
  return vec1.x === vec2.x && vec1.y === vec2.y && vec1.z === vec2.z;
}
/**
 * Projects a vector onto the surface of a cone defined by axis and angle (radians).
 * Throws if either vector is zero, or if a nonzero cone angle has no defined azimuth.
 */
export function projectToCone(vector: Vector3, coneAxis: Vector3, coneAngle: number): Vector3 {
  normalize(vector);
  const axisNormalized = normalize(coneAxis);
  const dotProduct = dot(vector, axisNormalized);
  const projectionLength = dotProduct;
  const perpendicularLength = projectionLength * Math.tan(coneAngle);

  const projectionOntoAxis = scale(axisNormalized, dotProduct);
  const perpendicularComponent = subtract(vector, projectionOntoAxis);
  const perpendicularMagnitude = magnitude(perpendicularComponent);
  if (perpendicularMagnitude === 0) {
    if (coneAngle === 0) return projectionOntoAxis;
    throw new RangeError("Cannot project onto a cone without a perpendicular direction");
  }
  const perpendicularAdjusted = scale(perpendicularComponent, perpendicularLength / perpendicularMagnitude);

  return add(projectionOntoAxis, perpendicularAdjusted);
}
/**
 * Constrains a vector to be within a cone defined by axis and angle (radians).
 */
export function constrainToCone(vector: Vector3, coneAxis: Vector3, coneAngle: number): Vector3 {
  if (angleBetween(vector, coneAxis) > coneAngle) {
    return projectToCone(vector, coneAxis, coneAngle);
  }
  return vector;
}
/**
 * Returns the axis with the largest absolute value; ties prefer X, then Y, then Z.
 */
export function biggestAxis(_vector: Vector3): Axis {
  const vector = { x: Math.abs(_vector.x), y: Math.abs(_vector.y), z: Math.abs(_vector.z) };
  if (vector.x >= vector.y && vector.x >= vector.z) {
    return "x";
  } else if (vector.y >= vector.z) {
    return "y";
  }
  return "z";
}
/**
 * Computes an escape vector based on which sides are blocked (solid).
 * Throws when blocked sides produce no net direction.
 */
export function escapeVector(
  top: boolean,
  bottom: boolean,
  left: boolean,
  right: boolean,
  front: boolean,
  back: boolean
): Vector3 {
  const escapeVector: Vector3 = { x: 0, y: 0, z: 0 };

  if (top) escapeVector.y -= 1; // If top is solid, move down
  if (bottom) escapeVector.y += 1; // If bottom is solid, move up

  if (left) escapeVector.x += 1; // If left is solid, move right
  if (right) escapeVector.x -= 1; // If right is solid, move left

  if (front) escapeVector.z += 1; // If front is solid, move back
  if (back) escapeVector.z -= 1; // If back is solid, move forward

  // Normalize to keep movement consistent in all directions
  return normalize(escapeVector);
}
/**
 * Checks if a nonzero vector is parallel to a major axis within a tolerance. Returns the axis name or false.
 */
export function isParallelToAxis(vector: Vector3, tolerance: number = 1e-6): Axis | false {
  normalize(vector);
  if (Math.abs(vector.y) < tolerance && Math.abs(vector.z) < tolerance) {
    return "x";
  } else if (Math.abs(vector.x) < tolerance && Math.abs(vector.z) < tolerance) {
    return "y";
  } else if (Math.abs(vector.x) < tolerance && Math.abs(vector.y) < tolerance) {
    return "z";
  }
  return false;
}
/**
 * Applies Math.floor to all components of a vector.
 */
export function floor(vector: Vector3): Vector3 {
  return { x: Math.floor(vector.x), y: Math.floor(vector.y), z: Math.floor(vector.z) };
}
/**
 * Applies Math.ceil to all components of a vector.
 */
export function ceil(vector: Vector3): Vector3 {
  return { x: Math.ceil(vector.x), y: Math.ceil(vector.y), z: Math.ceil(vector.z) };
}
/**
 * Checks if a vector lies on a major axis plane within a tolerance. Returns the plane name or false.
 */
export function isOnAxisPlane(vector: Vector3, tolerance: number = 0.05): AxisPlane | false {
  const isXZ = Math.abs(vector.y) < tolerance;
  const isXY = Math.abs(vector.z) < tolerance;
  const isYZ = Math.abs(vector.x) < tolerance;
  if (isXZ) return "xz";
  if (isXY) return "xy";
  if (isYZ) return "yz";
  return false;
}
/**
 * Snaps a nonzero vector to the nearest major axis (returns a unit vector along the largest component).
 */
export function snapToAxis({ x, y, z }: Vector3): Vector3 {
  normalize({ x, y, z });
  const absX = Math.abs(x);
  const absY = Math.abs(y);
  const absZ = Math.abs(z);

  if (absX >= absY && absX >= absZ) {
    return { x: Math.sign(x), y: 0, z: 0 };
  } else if (absY >= absX && absY >= absZ) {
    return { x: 0, y: Math.sign(y), z: 0 };
  } else {
    return { x: 0, y: 0, z: Math.sign(z) };
  }
}
/**
 * Rotates a vector around a given axis by a specified angle (radians).
 */
export function rotateVectorAroundAxis(vector: Vector3, axis: Vector3, angle: number): Vector3 {
  const k = normalize(axis);

  // Rodrigues' rotation formula
  const cosTheta = Math.cos(angle);
  const sinTheta = Math.sin(angle);

  const dotProduct = dot(k, vector);
  const crossProduct = cross(k, vector);

  return {
    x: vector.x * cosTheta + crossProduct.x * sinTheta + k.x * dotProduct * (1 - cosTheta),
    y: vector.y * cosTheta + crossProduct.y * sinTheta + k.y * dotProduct * (1 - cosTheta),
    z: vector.z * cosTheta + crossProduct.z * sinTheta + k.z * dotProduct * (1 - cosTheta),
  };
}
/**
 * Generates a random unit vector perpendicular to a nonzero vector.
 */
export function randomPerpendicular(vector: Vector3): Vector3 {
  const direction = normalize(vector);
  const basis = perpendicularUnit(direction);
  const angle = Math.random() * 2 * Math.PI;
  return add(scale(basis, Math.cos(angle)), scale(cross(direction, basis), Math.sin(angle)));
}
/**
 * Checks if two nonzero vectors are parallel (cross product is zero vector).
 */
export function areParallel(v1: Vector3, v2: Vector3): boolean {
  const crossProduct = cross(normalize(v1), normalize(v2));
  return crossProduct.x === 0 && crossProduct.y === 0 && crossProduct.z === 0;
}
/**
 * Generates an array of vectors within a cone (angle in radians) around a given vector.
 */
export function coneVectors(vector: Vector3, coneAngle: number, amount: number): Vector3[] {
  const vectors: Vector3[] = [];
  for (let i = 0; i < amount; i++) {
    const randomAxis = randomPerpendicular(vector);
    const randomAngle = (Math.random() * coneAngle) / 2;
    vectors.push(rotateVectorAroundAxis(vector, randomAxis, randomAngle));
  }
  return vectors;
}
/**
 * Generates all integer coordinates within a sphere of given center and radius.
 */
export function generateSphereCoordinates(center: Vector3, radius: number): Vector3[] {
  const { x: cx, y: cy, z: cz } = center;
  if (!Number.isFinite(cx) || !Number.isFinite(cy) || !Number.isFinite(cz) || !Number.isFinite(radius) || radius < 0) {
    throw new RangeError("Sphere center and radius must be finite, and radius must be non-negative");
  }
  const minX = Math.ceil(cx - radius);
  const maxX = Math.floor(cx + radius);
  const minY = Math.ceil(cy - radius);
  const maxY = Math.floor(cy + radius);
  const minZ = Math.ceil(cz - radius);
  const maxZ = Math.floor(cz + radius);
  if (![minX, maxX, minY, maxY, minZ, maxZ].every(Number.isSafeInteger)) {
    throw new RangeError("Sphere coordinate bounds must be safe integers");
  }
  const radiusSquared = radius * radius;
  const coordinates: Vector3[] = [];

  // Loop through all integer coordinates within a cube enclosing the sphere
  for (let x = minX; x <= maxX; x++) {
    for (let y = minY; y <= maxY; y++) {
      for (let z = minZ; z <= maxZ; z++) {
        const distanceSquared = (x - cx) ** 2 + (y - cy) ** 2 + (z - cz) ** 2;
        if (distanceSquared <= radiusSquared) {
          coordinates.push({ x, y, z });
        }
      }
    }
  }
  return coordinates;
}
