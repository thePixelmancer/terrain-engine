import { system } from "@minecraft/server";
import * as vector3 from "@utils/vectorUtils.ts";
import { isSolid } from "@utils/minecraftUtils.ts";
import { toDegrees } from "@utils/mathUtils.ts";

const PROJECT_NAMESPACE = "tsunami_dungeons";

export class PhysicsProjectile {
  static DEFAULT_SETTINGS = {
    gravity: 0.2,
    power: 1,
    inertia: 0.99,
    waterInertia: 0.95,
    size: 0.07,
    uncertainty: 0,
    bounciness: 0.3,
    bounceCooldownDuration: 5,
    destroyOnGround: false,
    destroyOnWater: false,
    destroyOnEntity: false,
    stickInBlocks: false,
    maxBounceCount: 0,
    despawnTimer: 200,
    onBlockHit: null,
    onEntityHit: null,
    onDespawn: null,
  };

  constructor(settings = {}, owner) {
    if (!owner) throw new Error("PhysicsProjectile requires an owner");

    // Merge settings with defaults
    const finalSettings = { ...PhysicsProjectile.DEFAULT_SETTINGS, ...settings };
    Object.assign(this, finalSettings);

    // Initialize core properties
    this.owner = owner;
    this.entity = this.spawnInitialEntity(settings.entity);
    this.updateProjectileLoop = null;

    // Initialize state
    this.velocity = vector3.zero();
    this.bounceCount = 0;
    this.fallTicks = 0;
    this.bounceCooldown = 0;
    this.hitBlocks = null;
    this.destroyed = false;
    // Tracks effective inertia separately so waterInertia doesn't permanently overwrite inertia
    this._currentInertia = this.inertia;
  }

  updateVisualRotation() {
    if (!this.entity?.isValid) return;

    const velocity = this.velocity;
    if (vector3.magnitude(velocity) <= 0.1) return;

    this.entity.setProperty(`${PROJECT_NAMESPACE}:pitch`, toDegrees(vector3.pitch(velocity)));
  }

  spawnInitialEntity(entityType) {
    const headLocation = this.owner.getHeadLocation();
    const entity = this.owner.dimension.spawnEntity(entityType, headLocation);
    entity.setProperty(`${PROJECT_NAMESPACE}:pitch`, toDegrees(vector3.pitch(this.owner.getViewDirection())));
    entity.setProperty(`${PROJECT_NAMESPACE}:yaw`, toDegrees(vector3.yaw(this.owner.getViewDirection())));
    const projectileComponent = entity.getComponent("minecraft:projectile");
    if (projectileComponent) projectileComponent.owner = this.owner;
    return entity;
  }

  addUncertainty(vector) {
    return vector3.add(vector, vector3.scale(vector3.random(), this.uncertainty));
  }

  shoot(direction = this.owner.getViewDirection(), power = this.power) {
    // Guard against double-shooting, which would leak the first interval
    if (this.updateProjectileLoop) return;

    this.velocity = vector3.scale(this.addUncertainty(direction), power);

    this.updateProjectileLoop = system.runInterval(() => {
      if (this.shouldDestroyProjectile()) {
        this.onDespawn?.({
          projectileId: this.entity?.typeId,
          location: this.entity?.location,
          dimension: this.entity?.dimension,
          itemDamage: this.entity?.getDynamicProperty(`${PROJECT_NAMESPACE}:item_damage`),
        });
        this.cleanupProjectile();
        return;
      }

      this.despawnTimer--;
      this.hitBlocks = this.detectNearbyCollisions();

      if (!this.hitBlocks || !this.stickInBlocks) {
        this.applyPhysics();
      }

      this.updateFallState();
      this.updateEntityVelocity();
      this.updateVisualRotation();
      this.handleImpactEffects();
    }, 1);
  }

  shouldDestroyProjectile() {
    return this.destroyed || this.despawnTimer <= 0 || !this.isEntityValid();
  }

  isEntityValid() {
    return this.entity?.isValid;
  }

  detectNearbyCollisions() {
    if (!this.isEntityValid()) return null;

    const directions = {
      down: { x: 0, y: -this.size, z: 0 },
      up: { x: 0, y: this.size, z: 0 },
      east: { x: this.size, y: 0, z: 0 },
      west: { x: -this.size, y: 0, z: 0 },
      north: { x: 0, y: 0, z: -this.size },
      south: { x: 0, y: 0, z: this.size },
    };

    const collisionResults = {};
    let hasCollision = false;

    for (const [direction, offset] of Object.entries(directions)) {
      const block = this.entity.dimension.getBlock(vector3.add(this.entity.location, offset));
      collisionResults[direction] = isSolid(block);
      if (collisionResults[direction]) hasCollision = true;
    }

    return hasCollision ? collisionResults : null;
  }

  applyPhysics() {
    // Apply constant gravity per tick (accumulates into velocity naturally)
    this.velocity.y -= this.gravity;
    this.velocity = vector3.scale(this.velocity, this._currentInertia);
    this.bounceCooldown = Math.max(0, this.bounceCooldown - 1);
  }

  updateFallState() {
    const shouldResetFall = (this.stickInBlocks && this.hitBlocks) || (!this.stickInBlocks && this.hitBlocks?.down);
    this.fallTicks = shouldResetFall ? 0 : this.fallTicks + 1;
  }

  handleImpactEffects() {
    if (this.bounceCooldown > 0) return;

    // Handle water as a special block type
    if (this.entity?.isInWater) {
      this.handleWaterImpact();
    } else {
      // Restore base inertia when leaving water
      this._currentInertia = this.inertia;
    }

    // Handle block collisions
    if (this.hitBlocks && this.bounceCount <= this.maxBounceCount) {
      this.handleBlockImpact();
    }

    // Handle entity collisions
    if (this.entity?.getProperty(`${PROJECT_NAMESPACE}:hit_entity`)) {
      this.handleEntityImpact();
    }
  }

  handleBlockImpact() {
    this.onBlockHit?.({
      projectileObject: this,
    });

    if (this.destroyOnGround) {
      this.cleanupProjectile();
      return;
    }
    this.bounce();
  }

  handleWaterImpact() {
    if (this.destroyOnWater) {
      this.onWaterHit?.({
        projectileObject: this,
      });
      this.cleanupProjectile();
      return;
    }
    // Only affect effective inertia, not the base setting
    this._currentInertia = this.waterInertia;
  }

  handleEntityImpact() {
    this.onEntityHit?.({
      projectileObject: this,
    });

    if (this.destroyOnEntity) {
      this.cleanupProjectile();
      return;
    }
  }

  bounce() {
    const { down, up, east, west, north, south } = this.hitBlocks;
    if (down || up) this.velocity.y *= -1;
    if (east || west) this.velocity.x *= -1;
    if (north || south) this.velocity.z *= -1;

    this.velocity = vector3.scale(this.velocity, this.bounciness);
    this.bounceCount++;
    this.bounceCooldown = this.bounceCooldownDuration;
  }

  updateEntityVelocity() {
    if (!this.isEntityValid()) return;

    this.entity.clearVelocity();
    this.entity.applyImpulse(this.velocity);
  }

  cleanupProjectile() {
    this.destroyed = true;
    system.clearRun(this.updateProjectileLoop);
    this.killProjectile();
  }

  killProjectile() {
    this.entity?.remove();
    this.entity = null;
  }
}

/* ------------------------------------------------------------------------------------ */

export function shootPhysicsProjectile(owner, settings) {
  const projectile = new PhysicsProjectile(settings, owner);
  projectile.shoot();
  return projectile;
}

function shootNativeProjectile(owner, identifier, power, uncertainty = 0.0) {
  const headLocation = owner.getHeadLocation();
  const projectile = owner.dimension.spawnEntity(identifier, headLocation);
  const projectileComp = projectile.getComponent("minecraft:projectile");
  if (projectileComp) {
    projectileComp.owner = owner;
    projectileComp.shoot(scale(owner.getViewDirection(), power), { uncertainty: uncertainty });
  }
}
