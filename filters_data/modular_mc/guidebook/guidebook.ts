import { EasyMenu } from "@EasyMenu";
import { Player, world } from "@minecraft/server";

function createGuidebook(player: Player) {
  return new EasyMenu(player, {
    settings: {
      backButton: { enabled: true, label: "« Back", divider: true },
    },

    pages: {
      start: ({ player }) => ({
        title: "Guidebook",
        content: [
          `Welcome to the guidebook, §e${player.name}§r.`,
          "---",
          {
            type: "button",
            label: "Travel to Astral",
            link: "exit",
            onClick: (player) => {
              player.teleport(
                {
                  x: player.location.x,
                  y: 200,
                  z: player.location.z,
                },
                { forceProvidedPositionOnDimensionChange: true, dimension: world.getDimension("@namespace:astral") }
              );
            },
          },
          {
            type: "button",
            label: "Travel to Meteor",
            link: "exit",
            onClick: (player) => {
              player.teleport(
                {
                  x: player.location.x,
                  y: 200,
                  z: player.location.z,
                },
                { forceProvidedPositionOnDimensionChange: true, dimension: world.getDimension("@namespace:meteor") }
              );
            },
          },
          "[](gettingStarted)",
          "[](about)",
          "[](help)",
          "[](credits)",
        ],
      }),

      gettingStarted: () => ({
        title: "Getting Started",
        content: [
          "Use this page to explain how players can get started with your add-on.",
          "---",
          "# First steps",
          "Describe the first things players should do.",
          "~",
          "# Features",
          "Explain the main features and how to use them.",
        ],
      }),

      about: () => ({
        title: "About",
        content: [
          "Add a short description of your add-on here.",
          "---",
          "# Details",
          "Include any useful information players should know.",
        ],
      }),

      help: () => ({
        title: "Help & Support",
        content: [
          "# Support",
          "Add your support link or contact information here.",
          "---",
          "# Reporting an issue",
          "Tell players where and how to report problems.",
        ],
      }),

      credits: () => ({
        title: "Credits",
        content: [
          "# Contributors",
          "Add contributor names and roles here.",
          "---",
          "# Special thanks",
          "Thank your testers and supporters.",
        ],
      }),
    },
  });
}

world.afterEvents.itemUse.subscribe((event) => {
  if (event.itemStack.typeId === "@namespace:guidebook") {
    createGuidebook(event.source).showForm("start");
  }
});
