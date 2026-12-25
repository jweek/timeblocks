// Builds dist/ for the package. It clears dist/ first, builds the library and the worker, and rolls
// the type declarations into one file with only the public API. Sets NODE_ENV here because it is
// not set the same way on every shell.
const { spawnSync } = require("child_process");
const fs = require("fs");
const path = require("path");

function run(script, args) {
  const result = spawnSync(process.execPath, [script, ...args], {
    cwd: __dirname,
    env: { ...process.env, NODE_ENV: "production" },
    stdio: "inherit",
  });
  if (result.status !== 0) process.exit(result.status ?? 1);
}

const dist = path.join(__dirname, "dist");
fs.rmSync(dist, { recursive: true, force: true });
run(require.resolve("webpack-cli/bin/cli.js"), []);

// The declarations of the public API in one file. The ambient declarations of the build (IS_DEBUG and the
// worker messages) live in a file that nothing imports, so a throwaway entry file refers to it.
const entry = path.join(__dirname, "src", "lib", "index_types.ts");
fs.writeFileSync(entry, '/// <reference path="./types/timeblocks.d.ts" />\nexport * from "./index";\n');
try {
  const { generateDtsBundle } = require("dts-bundle-generator");
  const [text] = generateDtsBundle([{ filePath: entry, output: { noBanner: true } }], { preferredConfigPath: path.join(__dirname, "tsconfig.json") });
  fs.writeFileSync(path.join(dist, "index.d.ts"), text);
} finally {
  fs.rmSync(entry, { force: true });
}

// The ES module entry: it hands on the names of the one bundle, so that `import` and `require` get the same classes.
const names = Object.keys(require(path.join(dist, "timeblocks-esm.js"))).sort();
fs.writeFileSync(path.join(dist, "timeblocks.mjs"), `import timeblocks from "./timeblocks-esm.js";\n\nexport const { ${names.join(", ")} } = timeblocks;\nexport default timeblocks;\n`);

// webpack also writes a declaration file for every source file. Only the files of the package stay.
const keep = ["timeblocks-esm.js", "timeblocks.mjs", "tb-worker.js", "index.d.ts"];
for (const name of fs.readdirSync(dist)) {
  if (!keep.includes(name)) fs.rmSync(path.join(dist, name), { recursive: true, force: true });
}
