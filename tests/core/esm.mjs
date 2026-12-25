// The package read as an ES module: every name can be imported, and it is the same class `require` gives.
import { createRequire } from "node:module";
import timeblocks, * as named from "timeblocks";
import { TimeBlocks, TBInterval } from "timeblocks";

const required = createRequire(import.meta.url)("timeblocks");
const names = Object.keys(required);
const wrong = names.filter((name) => named[name] !== required[name] || timeblocks[name] !== required[name]);
const ran = new TimeBlocks("DW(1)", { timeZone: "UTC" }).getRangeData(new Date(Date.UTC(2023, 0, 1)), TBInterval.DAY, 2).bits.toString();
if (names.length === 0 || wrong.length || ran !== "01") {
  console.log(`es module: failed. wrong names [${wrong}], bits ${ran}`);
  process.exit(1);
}
console.log(`es module: ${names.length} of ${names.length} names passed, 0 failed`);
