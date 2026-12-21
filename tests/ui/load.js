// Loads files of ui/src in Node, for the files that have no DOM: each is transpiled and its
// relative imports are read from the same folder.
const fs = require("fs");
const path = require("path");
const ts = require("typescript");

const folder = path.join(__dirname, "../../ui/src");
const loaded = {};

function load(name) {
  if (loaded[name]) return loaded[name].exports;
  const source = fs.readFileSync(path.join(folder, name + ".ts"), "utf8");
  const code = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
  }).outputText;
  const module = { exports: {} };
  loaded[name] = module;
  const localRequire = (request) => (request.startsWith("./") ? load(request.slice(2)) : require(request));
  new Function("module", "exports", "require", code)(module, module.exports, localRequire);
  return module.exports;
}

module.exports = load;
