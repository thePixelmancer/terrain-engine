export function toDegrees(radians: number): number {
  return (radians * 180) / Math.PI;
}

export function toRadians(degrees: number): number {
  return (degrees * Math.PI) / 180;
}

export function hash3D(x: number, y: number, z: number): number {
  return x * 31 + y * 37 + z * 41;
}
