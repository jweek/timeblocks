// Builds ../dist. Sets NODE_ENV here because the root build script does not run on Windows.
const { spawnSync } = require("child_process");
const fs = require("fs");
const path = require("path");

const root = path.resolve(__dirname, "..");
const cli = path.join(root, "node_modules", "webpack-cli", "bin", "cli.js");
if (!fs.existsSync(cli)) {
  console.error("The library's dependencies are missing. Run `npm ci` in " + root);
  process.exit(1);
}
const result = spawnSync(process.execPath, [cli], {
  cwd: root,
  env: { ...process.env, NODE_ENV: "production" },
  stdio: "inherit",
});
process.exit(result.status ?? 1);
