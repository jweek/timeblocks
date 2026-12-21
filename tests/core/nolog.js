// The production bundles must hold no trace output. Every trace message starts with "[tb]"
// and sits behind IS_DEBUG, so a message found in a bundle was left unguarded.
const fs = require("fs");
const path = require("path");

const dist = path.join(__dirname, "../../dist");
let failed = 0;
for (const file of ["timeblocks-esm.js", "tb-worker.js"]) {
  const text = fs.readFileSync(path.join(dist, file), "utf8");
  const at = text.indexOf("[tb]");
  if (at >= 0) {
    failed++;
    console.log(`FAIL ${file} holds trace output: ${JSON.stringify(text.slice(at, at + 60))}`);
  }
}
console.log(`production bundles: ${2 - failed} of 2 free of trace output`);
process.exit(failed ? 1 : 0);
