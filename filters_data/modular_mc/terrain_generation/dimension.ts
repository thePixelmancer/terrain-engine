import { system } from "@minecraft/server";

system.beforeEvents.startup.subscribe((event) => {
  event.dimensionRegistry.registerCustomDimension("@namespace:astral");
  event.dimensionRegistry.registerCustomDimension("@namespace:meteor");
});
