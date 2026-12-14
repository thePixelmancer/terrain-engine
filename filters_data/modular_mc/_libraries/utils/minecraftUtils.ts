import type { Block, Player, RawMessage, TitleDisplayOptions, Vector3 } from "@minecraft/server";
import { hash3D } from "./mathPrimitives.ts";

export function applyImpulse(player: Player, vector: Vector3): void {
  const { x, y, z } = vector;
  // Matches the old (directionX, directionZ, strength = |xz| * 2) call: force = direction * strength
  player.applyKnockback({ x: x * 2, z: z * 2 }, y);
}
export function sendActionBarMessage(player: Player, message: string | RawMessage | (string | RawMessage)[]): void {
  player.onScreenDisplay.setActionBar(message);
}
export function sendTitleMessage(
  player: Player,
  message: string | RawMessage | (string | RawMessage)[],
  options: TitleDisplayOptions = { stayDuration: 40, fadeInDuration: 10, fadeOutDuration: 10 }
): void {
  player.onScreenDisplay.setTitle(message, options);
}
/** Tests for a raycast hit above the block's center; not the inverse of isAiry. */
export function isSolid(block: Block | undefined): boolean {
  const hit = block?.dimension.getBlockFromRay(
    block.center(),
    { x: 0, y: 0.1, z: 0 },
    {
      maxDistance: 1,
      includeLiquidBlocks: true,
      includePassableBlocks: false,
    }
  );
  return hit ? true : false;
}
/** Tests air, liquids and a list of non-solid block types; not the inverse of isSolid. */
export function isAiry(block: Block | undefined): boolean {
  const nonSolidBlocksSet = new Set([
    "minecraft:activator_rail",
    "minecraft:air",
    "minecraft:bamboo",
    "minecraft:banner",
    "minecraft:beetroot",
    "minecraft:carpet",
    "minecraft:carrot",
    "minecraft:chorus_flower",
    "minecraft:chorus_plant",
    "minecraft:cobweb",
    "minecraft:cocoa",
    "minecraft:dead_bush",
    "minecraft:detector_rail",
    "minecraft:end_gateway",
    "minecraft:end_portal",
    "minecraft:fire",
    "minecraft:flower",
    "minecraft:flower_pot",
    "minecraft:frogspawn",
    "minecraft:fungus",
    "minecraft:glow_berries",
    "minecraft:glow_lichen",
    "minecraft:short_grass",
    "minecraft:tall_grass",
    "minecraft:hanging_roots",
    "minecraft:kelp",
    "minecraft:ladder",
    "minecraft:lever",
    "minecraft:light_block",
    "minecraft:lily_pad",
    "minecraft:mangrove_propagule",
    "minecraft:melon_seeds",
    "minecraft:moss_carpet",
    "minecraft:mushroom",
    "minecraft:nether_portal",
    "minecraft:nether_sprouts",
    "minecraft:nether_wart",
    "minecraft:pink_petals",
    "minecraft:pitcher_plant",
    "minecraft:pitcher_pod",
    "minecraft:potato",
    "minecraft:powder_snow",
    "minecraft:snow_layer",
    "minecraft:powered_rail",
    "minecraft:pressure_plate",
    "minecraft:pumpkin_seeds",
    "minecraft:rail",
    "minecraft:redstone_comparator",
    "minecraft:redstone_dust",
    "minecraft:redstone_repeater",
    "minecraft:redstone_torch",
    "minecraft:roots",
    "minecraft:sapling",
    "minecraft:sculk_vein",
    "minecraft:shrub",
    "minecraft:sign",
    "minecraft:small_dripleaf",
    "minecraft:snow",
    "minecraft:spore_blossom",
    "minecraft:string",
    "minecraft:structure_void",
    "minecraft:sugar_cane",
    "minecraft:sweet_berries",
    "minecraft:torch",
    "minecraft:torchflower_seeds",
    "minecraft:tripwire_hook",
    "minecraft:turtle_egg",
    "minecraft:twisting_vines",
    "minecraft:vine",
    "minecraft:weeping_vines",
    "minecraft:wheat_seeds",
  ]);
  if (block) {
    return block.isAir || nonSolidBlocksSet.has(block.typeId) || block.isLiquid;
  } else {
    return false;
  }
}
export function blockToChunkCoords(coords: Vector3, chunkSize: number = 16): Vector3 {
  const x = Math.floor(coords.x / chunkSize);
  const y = Math.floor(coords.y / chunkSize);
  const z = Math.floor(coords.z / chunkSize);
  return { x, y, z };
}

export function chunkSeed(coords: Vector3, chunkSize: number = 16): number {
  const chunkCoords = blockToChunkCoords(coords, chunkSize);
  return hash3D(chunkCoords.x, chunkCoords.y, chunkCoords.z);
}
