export const MAP = [
  { source: "**/*.item.json", target: "BP/items/@team/@proj/" },
  { source: "guidebook.png", target: "RP/textures/@team/@proj/items/" },
  { source: "*.recipe.json", target: "BP/recipes/@team/@proj/" },
  { source: "images/icons/*.png", target: "RP/textures/@team/@proj/guidebook/icons/" },
  { source: "images/recipes/*.png", target: "RP/textures/@team/@proj/guidebook/recipes/" },
  {
    source: "item_texture.json",
    target: "RP/textures/item_texture.json",
    onConflict: "merge",
  },
  {
    source: "**/*.lang",
    target: "RP/texts/",
    onConflict: "appendEnd",
  },
];
export const SCRIPTS = ["./guidebook.ts"];
