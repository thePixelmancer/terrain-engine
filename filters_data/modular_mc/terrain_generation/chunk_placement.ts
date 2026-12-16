import { system, world } from "@minecraft/server";

const DIMENSION_FEATURE_PASSES: Record<string, string[]> = {
  "@namespace:astral": [
    "@namespace:@namespace_chunk_scatter.feature",
    "@namespace:@namespace_tree_scatter.feature",
  ],
  "@namespace:meteor": ["@namespace:@namespace_meteor_chunk_scatter.feature"],
};
const pendingChunks = new Set<string>();

world.afterEvents.chunkLoad.subscribe((event) => {
  const { chunkX, chunkZ, dimension } = event;
  const featurePasses = DIMENSION_FEATURE_PASSES[dimension.id];
  if (!featurePasses) return;

  const marker = `@namespace:terrain:${dimension.id}:${chunkX}:${chunkZ}`;
  system.runJob(
    (function* () {
      if (pendingChunks.has(marker)) return;
      pendingChunks.add(marker);
      try {
        const generated = world.getDynamicProperty(marker);
        if (generated === true) return;
        if (generated !== undefined) {
          throw new Error(`Unexpected terrain generation marker: ${marker}`);
        }

        for (const feature of featurePasses) {
          // Chunks without an island place nothing, which is expected.
          dimension.placeFeature(feature, {
            x: chunkX * 16,
            y: 0,
            z: chunkZ * 16,
          });
          yield;
        }
        world.setDynamicProperty(marker, true);
      } catch (error) {
        console.error(`Failed to generate terrain in chunk ${chunkX}, ${chunkZ}: ${error}`);
      } finally {
        pendingChunks.delete(marker);
      }
    })()
  );
});
