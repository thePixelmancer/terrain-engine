import { world } from "@minecraft/server";

world.afterEvents.playerSpawn.subscribe((event) => {
  if (event.initialSpawn) {
    if (!event.player.getDynamicProperty("@namespace:joined_server")) {
      event.player.runCommand("give @s @namespace:guidebook");
      event.player.setDynamicProperty("@namespace:joined_server", true);
    }
    const joinMessage = { translate: "@namespace.welcome_message" };
    event.player.sendMessage(joinMessage);
  }
});
