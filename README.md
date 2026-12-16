# Quickstart Guide for Testers

This guide explains how to build the addon content for testing.

## Prerequisites

- **Windows PowerShell** (built into Windows)
- **Regolith** build system for Minecraft Bedrock addons

### Installing Regolith

If you don't have Regolith installed, install it from:
https://github.com/Bedrock-OSS/regolith

## Building the Addon

1. **Run the build script by double-clicking it:**

   ```powershell
   .\build_project.ps1
   ```

2. **Follow the prompts:**
   - Press `Y` to continue when asked
   - When prompted for build profiles, choose **`release`** (option 3) to generate a portable `.mcaddon` file

## Build Profiles

The script will show you at least these options (or other options similarly named):

- **`dev`** - Outputs directly to Minecraft's development folders (for developers)
- **`default`** - Creates addon files in the project directory (for development)
- **`release`** - Creates a `.mcaddon` package for easy installation (**recommended for testers**)

## Output

After building with the **`release`** profile:

- A `.mcaddon` file will be generated in the project directory
- This file can be directly imported into Minecraft Bedrock Edition
- The file will be named similar to `Addon.Name.0.0.0.x.mcaddon`

## Installing the Built Addon

1. Open Minecraft Bedrock Edition
2. Go to Settings → Storage → Shared Content
3. Import the `.mcaddon` file
4. Enable the addon in your world settings

## Testing Sky Islands

- Test in a new world or previously ungenerated Astral chunks; already generated chunks are not rebuilt.
- The first entry in `terrain/@namespace_conditional.feature.json` initializes tuning variables and calculations, then returns 0 so it never places blocks. The next entry only checks placement.
- Tune `frequency` for terrain scale; `cutoff`, `height_scale`, `bottom_stretch`, and `mirror_y` for shape; and `warp_frequency`, `warp_offset`, and `warp_amplitude` for vertical waves.
- Terrain noise automatically blends three octaves at `frequency`, twice and four times `frequency`, with weights `1`, `0.5` and `0.25` and normalization by `1.75`, keeping the result within -1 to 1. The large-island preset uses frequency `0.002` and cutoff `0.25` for broad, more frequent islands.
- Lower frequency makes islands larger and farther apart horizontally. Raising cutoff selects fewer, narrower peaks rather than making islands larger. These islands can span many chunks, so explore farther from spawn.
- Height above the warped mirror plane is `(noise - 0.25) * 64`, reaching up to 48 blocks; the underside stretches twice that distance, up to 96 blocks.
- A second noise, `noise(x * 0.0008 + 100, z * 0.0008 + 100) * 20`, smoothly shifts both boundaries by up to 20 blocks. Its slower frequency gives broad height waves rather than rapid ripples.
- Stone fills from `center - height * 2` through `center + height`, where `center = 128 + warp`.
- The column scans y=12 through y=196, covering the deeper underside and both extremes of the height warp. The first pass places only stone.
- The second pass scatters over all 256 chunk columns and searches downward from y=197 with `search_range: 90`. This covers the lowest possible island top at y=108 without scanning down to the underside. `embed_in_surface: true` replaces the stone or dirt surface with grass.
- The chunk scatter offsets its origin to y=12; the column uses a zero-based fixed grid `[0, 184]` with step size 1. A fixed grid's extent alone does not set its absolute height.
- Guidebook travel starts at y=200, above the preset's maximum island height.
- When changing shape or warp settings, update the stone scan and grass search bounds if needed. For nonnegative scales, maximum height is `(1 - cutoff) * height_scale`; scan from `mirror_y - warp_amplitude - height * bottom_stretch` through `mirror_y + warp_amplitude + height`.
- The conditional feature reads `v.originx`, `v.originy`, and `v.originz` for its placement position.
- Add feature identifiers to the dimension's entry in `DIMENSION_FEATURE_PASSES` in `chunk_placement.ts` in placement order (`@namespace:astral` runs skylands, `@namespace:meteor` runs meteors; register new dimensions in `dimension.ts`). Each chunk job yields after each pass and is marked complete per dimension only after all passes finish; an exception leaves it eligible to retry all passes on its next load.
- Run the focused checks with `node --test tests\sky_islands.test.mjs tests\chunk_placement.test.mjs`.

## Troubleshooting

- **"Regolith is not installed"** - Install Regolith from the link above
- **Build fails** - Make sure you're running PowerShell in the correct project directory
- **Permission errors** - Run PowerShell as Administrator if needed

## Need Help?

If you encounter any issues during the build process, please report them with:

- The error message shown
- Which build profile you selected
- Your Windows version
