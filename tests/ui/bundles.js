// Each bundle in ui/dist loads, exports its controls, does not hold the core, and has no trace output.
const fs = require("fs");
const path = require("path");
const page = require("./dom");

const dist = path.join(__dirname, "../../ui/dist");
const wanted = {
  "timeblocks-ui-scrubber.js": ["TBScrubber", "TBScrubRow", "TBScrubLayer", "TBScrubLevel", "TBDuration"],
  "timeblocks-ui-calendar.js": ["TBCalendar", "TBCalendarSchedule"],
  "timeblocks-ui-blocks.js": ["TBBlockEditor"],
  "timeblocks-ui-query.js": ["TBQueryEditor", "TBBlockEditor", "TBHighlighter", "TBScrubber"],
  "timeblocks-ui.js": ["TBScrubber", "TBCalendar", "TBBlockEditor", "TBQueryEditor", "TBHighlighter"],
};
let failed = 0;
let checked = 0;
const check = (ok, message) => { checked++; if (!ok) { failed++; console.log("FAIL " + message); } };

page();
for (const [file, names] of Object.entries(wanted)) {
  const text = fs.readFileSync(path.join(dist, file), "utf8");
  check(!/\bconsole\./.test(text), `${file} calls console`);
  check(!text.includes("[tb]"), `${file} holds trace output`);
  check(!text.includes("Unknown time zone"), `${file} holds the core`);
  check(/require\("timeblocks"\)/.test(text), `${file} does not take the core from outside`);
  const exported = require(path.join(dist, file));
  for (const name of names) check(typeof exported[name] === "function", `${file} does not export ${name}`);
}
for (const name of ["timeblocks-ui", "timeblocks-ui-corporate", "timeblocks-ui-playground"]) {
  check(fs.existsSync(path.join(dist, name + ".css")), `${name}.css is not in dist`);
}
const exportsMap = JSON.parse(fs.readFileSync(path.join(__dirname, "../../ui/package.json"), "utf8")).exports;
check(exportsMap["./css/corporate"].default === "./dist/timeblocks-ui-corporate.css" && exportsMap["./css/playground"].default === "./dist/timeblocks-ui-playground.css", "the look stylesheets are not exported");
const types = fs.readdirSync(path.join(dist, "types"));
check(types.includes("index.d.ts") && types.includes("index_scrubber.d.ts"), "the type files are not in dist/types");
console.log(`bundles: ${checked} checks, ${failed} failed`);
process.exit(failed ? 1 : 0);
