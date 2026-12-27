// Builds dist/: clears it, builds the bundles, and writes the type declarations as one file for the
// package and a small file for each of the other entry points. Sets NODE_ENV here because it is not
// set the same way on every shell.
const { spawnSync } = require("child_process");
const fs = require("fs");
const path = require("path");

const dist = path.join(__dirname, "dist");
fs.rmSync(dist, { recursive: true, force: true });

const cli = require.resolve("webpack-cli/bin/cli.js");
const result = spawnSync(process.execPath, [cli], {
  cwd: __dirname,
  env: { ...process.env, NODE_ENV: "production" },
  stdio: "inherit",
});
if (result.status !== 0) process.exit(result.status ?? 1);

// webpack writes a declaration file for every source file. They are replaced by the rolled file, which
// keeps `import ... from "timeblocks"` as it is, and by one file per entry point that re-exports from it.
const types = path.join(dist, "types");
fs.rmSync(types, { recursive: true, force: true });
fs.rmSync(path.join(dist, "tsc"), { recursive: true, force: true });
fs.mkdirSync(types);
// In development the core is a link to the folder above, which would make the tool read it as part of
// this package. Keeping the link as it is makes the core a library, so it stays an import.
const config = path.join(__dirname, "tsconfig.dts.json");
fs.writeFileSync(config, JSON.stringify({ extends: "./tsconfig.json", compilerOptions: { preserveSymlinks: true } }));
try {
  const { generateDtsBundle } = require("dts-bundle-generator");
  const [text] = generateDtsBundle(
    [{ filePath: path.join(__dirname, "src", "index.ts"), libraries: { importedLibraries: ["timeblocks"] }, output: { noBanner: true } }],
    { preferredConfigPath: config }
  );
  fs.writeFileSync(path.join(types, "index.d.ts"), text);
} finally {
  fs.rmSync(config, { force: true });
}
// what a type check finds behind the stylesheet imports
fs.writeFileSync(path.join(types, "css.d.ts"), "export {};\n");
for (const name of ["scrubber", "calendar", "blocks", "query"]) {
  const source = fs.readFileSync(path.join(__dirname, "src", `index_${name}.ts`), "utf8");
  fs.writeFileSync(path.join(types, `index_${name}.d.ts`), source.replace(/from "\.\/[a-z]+"/g, 'from "./index"'));
}
