// Builds ../dist with the library's own build script, which clears it first.
const { spawnSync } = require("child_process");
const fs = require("fs");
const path = require("path");

const root = path.resolve(__dirname, "..");
if (!fs.existsSync(path.join(root, "node_modules", "webpack-cli"))) {
  console.error("The library's dependencies are missing. Run `npm ci` in " + root);
  process.exit(1);
}
const result = spawnSync(process.execPath, [path.join(root, "build.js")], { cwd: root, stdio: "inherit" });
process.exit(result.status ?? 1);
