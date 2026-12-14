const projectRoot = Deno.env.get("ROOT_DIR")!;
const gitCommand = new Deno.Command("git", {
  args: ["describe", "--tags", "--always", "--abbrev=0"],
  cwd: projectRoot,
});
const { stdout } = await gitCommand.output();
const version = new TextDecoder().decode(stdout).split("\n")[0].trim() || "unknown";

export const MAP = [
  {
    source: "**/*.lang",
    target: "RP/texts/",
    onConflict: "appendEnd",
    textTemplate: true,
    scope: {
      version,
    },
  },
];
export const SCRIPTS = ["./welcome.js"];
