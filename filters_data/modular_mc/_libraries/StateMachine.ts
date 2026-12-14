import { world, system, Entity, Player, EntityQueryOptions, PlayerLeaveAfterEvent } from "@minecraft/server";

const DIMENSIONS = ["overworld", "nether", "the_end", "@namespace:dream_1", "@namespace:dream_2"] as const;

export interface Transition<TActor extends Entity = Entity> {
  /** Name of the state to move to when the guard passes. */
  target: string;
  /** Return true to take this transition. */
  guard: (actor: TActor) => boolean;
  /** Runs after onExit of the old state and before onEntry of the new one. */
  action?: (actor: TActor) => void;
}

export interface State<TActor extends Entity = Entity> {
  onEntry?: (actor: TActor) => void;
  onTick?: (actor: TActor) => void;
  onExit?: (actor: TActor) => void;
  transitions?: Transition<TActor>[];
}

export interface StateMachineConfig<TActor extends Entity = Entity> {
  initial: string;
  states: Record<string, State<TActor>>;
}

/** A transition that can be forced from outside (no guard needed). */
type ForcedTransition<TActor extends Entity> = Pick<Transition<TActor>, "target" | "action">;

export class StateMachine<TActor extends Entity = Player> {
  readonly id: string;
  readonly config: StateMachineConfig<TActor>;
  readonly entityQuery: EntityQueryOptions;

  isActive = false;

  private readonly isPlayerMachine: boolean;
  private readonly actorStates = new Map<string, string>();
  private interval: number | null = null;
  private playerLeaveSubscription: ((event: PlayerLeaveAfterEvent) => void) | null = null;

  constructor(
    stateMachineId: string,
    config: StateMachineConfig<TActor>,
    entityQuery: EntityQueryOptions = { type: "minecraft:player" }
  ) {
    this.id = stateMachineId;
    this.config = config;
    this.entityQuery = entityQuery;
    this.isPlayerMachine = entityQuery.type === "minecraft:player";
  }

  getActors(): TActor[] {
    if (this.isPlayerMachine) {
      // world.getPlayers() doesn't accept a `type` filter
      const { type, ...playerQuery } = this.entityQuery;
      return world.getPlayers(playerQuery) as unknown as TActor[];
    }
    return DIMENSIONS.flatMap((dimensionId) => {
      try {
        return world.getDimension(dimensionId).getEntities(this.entityQuery) as TActor[];
      } catch (e) {
        console.warn(`[StateMachine] "${this.id}" — failed to get entities from dimension "${dimensionId}": ${e}`);
        return [];
      }
    });
  }

  activate(): void {
    if (this.isActive) {
      console.warn(`[StateMachine] "${this.id}" is already active.`);
      return;
    }
    this.isActive = true;
    this.interval = system.runInterval(() => {
      this.getActors().forEach((actor) => this.run(actor));
    });
    if (this.isPlayerMachine) {
      this.playerLeaveSubscription = world.afterEvents.playerLeave.subscribe((event) => {
        this.actorStates.delete(event.playerId);
      });
    }
  }

  deactivate(): void {
    if (!this.isActive) return;
    this.isActive = false;
    if (this.interval !== null) {
      system.clearRun(this.interval);
      this.interval = null;
    }
    if (this.playerLeaveSubscription) {
      world.afterEvents.playerLeave.unsubscribe(this.playerLeaveSubscription);
      this.playerLeaveSubscription = null;
    }
    this.actorStates.clear();
    this.getActors().forEach((actor) => {
      actor.setDynamicProperty(this.id, undefined);
    });
  }

  private getNextTransition(actor: TActor, currentState: State<TActor>): Transition<TActor> | null {
    if (!currentState.transitions) return null;
    for (const transition of currentState.transitions) {
      if (transition.guard(actor) === true) return transition;
    }
    return null;
  }

  private initActor(actor: TActor): void {
    const stored = actor.getDynamicProperty(this.id);
    const stateName = typeof stored === "string" ? stored : this.config.initial;
    const state = this.config.states[stateName];
    if (!state) {
      console.warn(`[StateMachine] "${this.id}" — initial state "${stateName}" does not exist.`);
      return;
    }
    actor.setDynamicProperty(this.id, stateName);
    state.onEntry?.(actor);
    this.actorStates.set(actor.id, stateName);
  }

  private transitionActor(actor: TActor, currentStateName: string, transition: ForcedTransition<TActor>): void {
    const { target, action } = transition;
    const currentState = this.config.states[currentStateName];
    const nextState = this.config.states[target];
    if (!nextState) {
      console.warn(`[StateMachine] "${this.id}" — transition target "${target}" does not exist on ${actor.id}.`);
      return;
    }
    currentState?.onExit?.(actor);
    action?.(actor);
    nextState.onEntry?.(actor);
    actor.setDynamicProperty(this.id, target);
    this.actorStates.set(actor.id, target);
  }

  /** Force a state change from outside the machine (e.g. stun, death, cutscene). */
  sendEvent(actor: TActor, targetStateName: string): void {
    const stateName = this.actorStates.get(actor.id);
    if (!stateName) return;
    this.transitionActor(actor, stateName, { target: targetStateName });
  }

  private run(actor: TActor): void {
    if (!actor.isValid) {
      this.actorStates.delete(actor.id);
      return;
    }
    try {
      if (!this.actorStates.has(actor.id)) this.initActor(actor);

      const stateName = this.actorStates.get(actor.id);
      if (!stateName) return; // initActor failed (already warned)

      const currentState = this.config.states[stateName];
      if (!currentState) {
        console.warn(`[StateMachine] "${this.id}" — actor "${actor.id}" is in unknown state "${stateName}".`);
        return;
      }

      currentState.onTick?.(actor);

      const transition = this.getNextTransition(actor, currentState);
      if (transition) this.transitionActor(actor, stateName, transition);
    } catch (e) {
      console.error(`[StateMachine] "${this.id}" — error on actor "${actor.id}": ${e}`);
    }
  }
}
