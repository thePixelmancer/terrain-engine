# Terrain object as the shared format (Molang is JS-compatible text)

Goal: copy [terrain.js](../filters_data/modular_mc/terrain_generation_coded/terrain.js) into the fiddle and
get the same terrain as in game. Each side works alone; the only thing they share is the `TERRAIN` constant.

## 1. Decision

Everything is one constant, `export const TERRAIN = { ... }`, in a self-contained file (no imports). It has two
forms, and the fiddle tells them apart by **looking at the values after evaluating the code once**, not by reading
the source text:

| `setup`, `chunk`, `column` | `blocks` | Form | Runs in |
|---|---|---|---|
| strings (or arrays of strings, in the fiddle) | a list of `{ condition, places_block }` rules | **Molang text** | Fiddle and game |
| functions | a function | **Functions** | Fiddle only (experimenting) |

The text form uses the Molang subset that is also valid JS, so the same strings run as JavaScript in the fiddle
and as Molang in the game. No interpreter or parser is used anywhere. Mixing the two forms is an error.

```
                         export const TERRAIN = { ... }
                                      │
                    ┌─────────────────┴──────────────────┐
              Molang text                           functions
        (strings / arrays + rules)             (setup, column, blocks)
          │                  │                          │
          ▼                  ▼                          ▼
    terrain-engine      perlin-fiddle              perlin-fiddle
    inserted into       turned once into           run as they are
    feature JSON        the same functions
```

The engine consumes only the text form, through `jsonTemplate` / `::TERRAIN.column` as before, and `_map.ts` imports
the `TERRAIN` object directly. Its only change is the `blocks` rules, which produce the block features. The engine
inserts each step as it is, so there the steps have to be strings; `terrain.js` uses `[...].join("")` for that.
The fiddle also accepts an array of strings and joins it itself.

## 2. Syntax

### Molang text (portable)

```js
export const TERRAIN = {
  settings: { base_y: 0, extent: [-32, 100] },

  // A step is a string. `[...].join("")` lets the lines carry comments (the fiddle also accepts the bare array).
  setup: [
    "v.base_y = 64;",
    "v.amplitude = 24;",
  ].join(""),

  // Optional. Runs once per chunk after setup; v.originx / v.originz are the chunk origin.
  // chunk: "...",

  column: [
    `v.height = math.floor(v.base_y + ${fractalNoise({ octaves: 3, scale: 100 })} * v.amplitude);`,
    "return 1;",
  ].join(""),

  // Once per block, top to bottom: the first rule whose `condition` is true places its `places_block`.
  // `places_block` is a block name, or an { r, g, b } color (0 to 1) for the fiddle only: the game build skips
  // those rules. Names are colored by the fiddle's own block-to-color database.
  blocks: [
    { condition: "v.originy == v.height", places_block: "minecraft:grass_block" },
    { condition: "v.originy > v.height - 4 && v.originy < v.height", places_block: "minecraft:dirt" },
    { condition: "v.originy <= v.height - 4", places_block: { r: 0.7, g: 0.7, b: 0.75 } }, // fiddle only
  ],
};

// Not exported: the file is self-contained, so the helper lives next to TERRAIN.
function fractalNoise(p) { /* returns a Molang string */ }
```

Why an ordered array of `{ condition, places_block }` rules instead of `{ block: condition }`:

- Order is explicit, and long conditions can be an array of strings so they can carry comments.
- The same block can appear in several rules (stone below the surface and stone in a cave, say).
- `places_block` is either a name string or an `{ r, g, b }` color in the 0-1 range. A string is looked up in the fiddle's
  block-to-color database (`blocks.js`; unknown names are white). A color object is used as-is, which is also how
  to color a block that has no database entry.
- A color rule exists only in the fiddle. The game build skips it, so rules after it apply in game where the fiddle
  would have stopped at the color rule. Use color rules for experiments, not for the final terrain.

In the engine, each distinct string `places_block` gets one generated `single_block_feature`, and each string-block rule
appends its `condition` to the block selection list, in order. The chunk feature's `iterations` is
`TERRAIN.setup + (TERRAIN.chunk ?? '') + 'return 256;'`, so a `return 0;` at the end of `chunk` skips the chunk.

### Functions (fiddle only)

```js
export const TERRAIN = {
  setup() { v.scale = 0.005; },
  column() { v.height = math.floor(64 + q.noise(v.originx * v.scale, v.originz * v.scale) * 30); return 1; },
  blocks() { return v.originy <= v.height ? "minecraft:stone" : null; },
};
```

These are the old `setup()`, `chunk()`, `column()` and `block()` functions with `block()` renamed to `blocks()`, and
they run exactly as before, except that `column()` must return a value like the Molang column does: a truthy result
(`1`) generates the column and a falsy one (`0`) skips it. An explicit `return false` still skips a chunk, and `blocks()` returns a name, an
`{ r, g, b }` object or a falsy value. Helper functions and constants can sit next to `TERRAIN`.
A `function` declaration list can also be referenced from it, e.g. `export const TERRAIN = { setup, column, blocks };`
with the functions declared below.

## 3. How the fiddle runs it

[voxel-worker.js](../../perlin-fiddle/script/voxel-worker.js) evaluates the user's code once per distinct source to get
the `TERRAIN` object, then checks the type of its parts:

```js
const terrain = evaluate(code).terrain;               // `export` is the only text removed from the source
const functions = [setup, chunk, column, blocks].filter((step) => typeof step === "function");
// all functions     -> function form: run setup/chunk/column/blocks as they are
// none are functions -> Molang text: flattenTerrain(terrain) writes the same functions, compiled once
// a mix              -> error
```

- The source text is not searched for modes or keywords. If there is no `TERRAIN`, the error says how to define it.
- Code is compiled once per source and reused for every chunk; the cheap evaluation of the user's top-level code
  repeats per chunk so each chunk gets its own `q` for the world seed.
- Molang text becomes functions in
  [terrain-object.js](../../perlin-fiddle/script/terrain-object.js): `blocks` becomes one `if (condition) return places_block;`
  chain,   `chunk` gets a one-line wrapper that turns Molang's `0` into the worker's `return false`, `column` is used as written (the worker skips a falsy result), and
  every `v.name` the steps mention is set to 0 at the start of `setup()` (unset variables read as 0 in Minecraft).
- The generated functions are what the worker runs, so Molang text costs nothing extra per block, column or chunk.

**Chunks are independent.** The game can generate up to 9 chunks at the same time, so `setup` and `chunk` must
never rely on state shared between chunks. The fiddle matches this: every chunk request gets its own fresh `v`.
This is also why `chunk` stays its own step instead of being folded into `setup`.

**Older code.** Saved code and share links from before `TERRAIN` (loose `function` declarations, or a bare block
script) are upgraded when they load into the editor: `block()` becomes `blocks()` and an
`export const TERRAIN = { ... }` line listing the functions is added. This happens once, in
[codemirror-setup.js](../../perlin-fiddle/script/codemirror-setup.js), and is not part of running the code.

## 4. No Molang parser, and JS stays open in the fiddle

There is no parser, interpreter or lint anywhere. The fiddle compiles each string as JavaScript, so it accepts
**more** than Molang:

| Style | What the code contains | Where it works |
|---|---|---|
| **Portable** | Molang text only the Molang/JS overlap (as in `terrain.js`) | Fiddle and game, same output |
| **Experimental** | Functions, or text with any JS: `const`, `let`, `if`, `===`, helper calls | Fiddle only |

Experimental code is how you prototype in the fiddle; when it is ready, rewrite it as portable text and paste it
into the game. If a string is not valid Molang the game reports it when the world loads. Keeping the strings
portable is the user's responsibility; the tools never check it.

## 5. Differences to watch for (valid in the fiddle, different or invalid in game)

| Trap | In the fiddle (JS) | In game (Molang) | Mitigation |
|---|---|---|---|
| `//`, `/* */` inside a string | allowed | parse error | Comment on the JS side (an array of strings) |
| `const`, `let`, `function`, `===`, backticks, `{r,g,b}` | allowed | invalid | Experimental style only (section 4) |
| Unset variable | `undefined` -> `NaN` | `0` | In text form the fiddle sets every `v.name` the steps mention to 0 first (`v["name"]` is not covered). Function form does not |
| `a && b`, `a \|\| b` as a value | returns an operand | returns 0 or 1 | Only matters when assigned; avoid |
| `a ? b` (no else), `loop()`, `for_each`, `->` | syntax error | valid | Not usable in the fiddle; game-only |
| `v.x = 1` with no `return` in a condition | n/a | needs `return` for multi-statement | Fiddle wraps single `condition` expressions in `return (...)`; `column` always needs its own `return` |
| Number precision | 64-bit doubles | single-precision floats (to my knowledge) | Small differences are possible at large coordinates |
| `q.noise` | the fiddle's own port ([noise.js](../../perlin-fiddle/script/noise.js)) | Minecraft's | Verify they match before trusting visual parity |

## 6. Status

1. **Fiddle input: done.** All fiddle examples, the default code, autocomplete hints and the documentation use
   `TERRAIN`. Function-form examples declare their functions and list them in `export const TERRAIN = { ... }`;
   `terrain_object.js`, `benchmark_object.js` are the Molang text form.
2. **Parity: checked manually.** The real `terrain.js` through the worker's `generateBlocks` matched an independent
   computation of surface heights and grass/dirt/stone for a whole chunk. The five older fiddles, converted from
   their previous syntax by the upgrade step, generate the same blocks as the new files. Not automated yet.
3. **Speed: same for both forms.** `benchmark_object.js` and `benchmark_functions.js` generate identical blocks
   (0 differences over several chunks) and take about the same time per chunk (about 65 ms each in the Node harness).
   An earlier version that interpreted the object inside the worker was slower, which is why the object is turned into
   functions instead.
4. **Engine:** [_map.ts](../filters_data/modular_mc/terrain_generation_coded/_map.ts) imports `TERRAIN` directly and skips
   color rules; the chunk feature uses `TERRAIN.chunk`; [shared_terrain.test.mjs](../tests/shared_terrain.test.mjs) covers it.
5. **Not done:** an automated parity test between the two projects; the Terser-based "copy script" button was changed
   to parse the code as a module (not tested against the CDN build).

## 7. Decisions

- **One constant for everything:** `TERRAIN` holds both the portable and the experimental form; the form is read
  from the types of its parts.
- **Block rules:** an ordered array of `{ condition, places_block }`; `places_block` is a name or an `{ r, g, b }` color (0-1), and
  color rules are fiddle-only.
- **`chunk` stays a separate step**, not folded into `setup`, because up to 9 chunks generate at the same time in
  game and each needs its own per-chunk values.
- **No helper exports:** helpers such as `fractalNoise` stay inside the file, which has no imports.
