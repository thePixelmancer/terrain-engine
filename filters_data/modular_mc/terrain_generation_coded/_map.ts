import { TERRAIN } from "./terrain.js";

// One rule per entry in TERRAIN.blocks, in order: the first `condition` that is true wins. Each distinct
// block gets one generated single_block_feature, and every rule's condition is merged (appended)
// into block_selection, so the same block can appear in several rules. Rules whose `places_block` is an
// { r, g, b } color are fiddle-only and are left out of the generated files.
export const BLOCKS = TERRAIN.blocks
  .filter(({ places_block }) => typeof places_block === "string")
  .map(({ condition, places_block }) => ({
    name: places_block,
    condition,
    id: places_block.replace(/\W+/g, "_"),
  }));
const UNIQUE_BLOCKS = [...new Map(BLOCKS.map((block) => [block.id, block])).values()];

export const MAP = [
  {
    source: "./features/chunk/*.feature.json",
    target: "BP/features/",
    jsonTemplate: true,
    scope: { TERRAIN },
  },
  {
    source: "./features/column/*.feature.json",
    target: "BP/features/",
    jsonTemplate: true,
    scope: { TERRAIN },
  },
  { source: "./features/**/*.feature_rule.json", target: "BP/feature_rules/" },
  ...UNIQUE_BLOCKS.map((block) => ({
    source: "./features/block/@namespace_block.feature.json",
    target: { path: "BP/features/", name: `@namespace_${block.id}_block.feature.json` },
    jsonTemplate: true,
    scope: { BLOCK: block },
  })),
  ...BLOCKS.map((block) => ({
    source: "./features/block/@namespace_block_selection.feature.json",
    target: "BP/features/",
    jsonTemplate: true,
    onConflict: "merge",
    scope: { BLOCK: block },
  })),
];
export const SCRIPTS = ["./dimension.ts", "./chunk_placement.ts"];
