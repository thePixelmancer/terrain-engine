import {
  system,
  BlockComponentRandomTickEvent,
  CustomComponentParameters,
  BlockCustomComponent,
} from "@minecraft/server";

type ParticleSpawnEntry =
  | {
      particle_id: string;
      chance?: number;
      position?: "center" | "top_center" | "bottom_center" | "origin";
    }
  | string;
type EmitParticleParams = {
  particles: ParticleSpawnEntry[];
};
/* ------------------------------------------------------------------------------------ */
const component: BlockCustomComponent = {
  onRandomTick(event: BlockComponentRandomTickEvent, data: CustomComponentParameters) {
    const params = data.params as EmitParticleParams;
    const particles = params.particles;
    if (!particles) return;

    for (const entry of particles) {
      // Handle both string and object entries
      const particleId = typeof entry === "string" ? entry : entry.particle_id;
      if (!particleId) continue;

      // 1. Chance check
      const chance = typeof entry === "string" ? 1 : entry.chance ?? 1;
      if (Math.random() > chance) continue;

      // 2. Position offset
      const position = typeof entry === "string" ? undefined : entry.position;
      const offset = getOffset(position);
      const { x, y, z } = event.block.location;

      event.block.dimension.spawnParticle(particleId, {
        x: x + offset.x,
        y: y + offset.y,
        z: z + offset.z,
      });
    }
  },
};

function getOffset(position: string | undefined): { x: number; y: number; z: number } {
  switch (position) {
    case "center":
      return { x: 0.5, y: 0.5, z: 0.5 };

    case "top_center":
      return { x: 0.5, y: 1, z: 0.5 };

    case "bottom_center":
      return { x: 0.5, y: 0, z: 0.5 };

    case "origin":
      return { x: 0, y: 0, z: 0 };
    default:
      return { x: 0, y: 0, z: 0 };
  }
}
/* ------------------------------------------------------------------------------------ */
system.beforeEvents.startup.subscribe((init) => {
  init.blockComponentRegistry.registerCustomComponent("@namespace:emit_particles", component);
});
