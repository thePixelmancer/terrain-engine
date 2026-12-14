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

## Troubleshooting

- **"Regolith is not installed"** - Install Regolith from the link above
- **Build fails** - Make sure you're running PowerShell in the correct project directory
- **Permission errors** - Run PowerShell as Administrator if needed

## Need Help?

If you encounter any issues during the build process, please report them with:

- The error message shown
- Which build profile you selected
- Your Windows version
