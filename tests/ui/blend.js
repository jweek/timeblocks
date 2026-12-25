// The blend mode of a scrubber row: a cell holds the layers that are on, and is drawn in their average color.
const { TimeBlocks, TBError } = require("timeblocks");
const load = require("./load");

const { ScrubBlend } = load("scrubblend");
const { ScrubComposite } = load("scrubcomposite");
const { TBScrubRow } = load("tbscrubrow");
const { TBScrubLayer } = load("tbscrublayer");

let checked = 0;
let failed = 0;
const check = (name, ok, detail = "") => {
  checked++;
  if (!ok) {
    failed++;
    console.log(`FAIL ${name} ${detail}`);
  }
};
const throws = (fn) => {
  try {
    fn();
  } catch (error) {
    return error instanceof TBError ? error.message : "wrong error: " + error.message;
  }
  return "no error";
};

const tb = new TimeBlocks("ALL", { timeZone: "UTC" });
const layer = (color, mode = "blend") => new TBScrubLayer(tb, color, mode);
const COLORS = ["#ff0000", "#00ff00", "#0000ff", "#ffff00", "#00ffff", "#ff00ff", "#808080"];

check("parse #RRGGBB", JSON.stringify(ScrubBlend.parse("#FF8800")) === "[255,136,0]");
check("parse #RGB", JSON.stringify(ScrubBlend.parse("#f80")) === "[255,136,0]");
check("parse refuses others", ["red", "#ff", "#ff88001", "rgb(1,2,3)", "", "var(--x)"].every((t) => ScrubBlend.parse(t) === undefined));

const layers = [layer("#ff0000"), layer("#0000ff")];
const table = ScrubBlend.table(layers);
check("table size", table.length === 4);
check("table: none is off", table[0] === "");
check("table: one layer is its color", table[1] === "rgb(255, 0, 0)" && table[2] === "rgb(0, 0, 255)");
check("table: two layers are averaged", table[3] === "rgb(128, 0, 128)", table[3]);
check("table: seven layers", ScrubBlend.table(COLORS.map((c) => layer(c))).length === 128);
check("table: all seven averaged", ScrubBlend.table(COLORS.map((c) => layer(c)))[127] === "rgb(128, 128, 128)", ScrubBlend.table(COLORS.map((c) => layer(c)))[127]);

check("isBlend", ScrubBlend.isBlend(layers) && !ScrubBlend.isBlend([layer("#ff0000", "over")]) && !ScrubBlend.isBlend([layer("#ff0000"), layer("#ff0000", "over")]) && !ScrubBlend.isBlend([]));

// compose: bit i is layer i
const bits = (...rows) => rows.map((r) => ({ get: (i) => r[i] }));
const cells = ScrubComposite.compose(["blend", "blend", "blend"], bits([1, 0, 1, 0, 0], [0, 1, 1, 0, 0], [0, 0, 1, 0, 1]), 0, 5);
check("compose a blend row", Array.from(cells).join() === "1,2,7,0,4", Array.from(cells));
check("compose respects the offset", Array.from(ScrubComposite.compose(["blend"], bits([0, 0, 1, 1]), 2, 2)).join() === "1,1");

// the rules
check("a blend layer needs a hex color", throws(() => layer("red")) === "a blend layer needs a hex color");
check("a blend layer needs a color", throws(() => layer(undefined)) === "a blend layer needs a hex color");
check("blend cannot be mixed", throws(() => new TBScrubRow("x", [layer("#ff0000"), layer(undefined, "over")])) === "blend layers cannot be mixed with other modes");
check("seven layers are allowed", throws(() => new TBScrubRow("x", COLORS.map((c) => layer(c)))) === "no error");
check("eight layers are not", throws(() => new TBScrubRow("x", [...COLORS, "#123456"].map((c) => layer(c)))) === "a blend row has at most 7 layers");
check("other modes are untouched", throws(() => new TBScrubRow("x", [layer("red", "over"), layer(undefined, "mask")])) === "no error");

console.log(`blend: ${checked} checks, ${failed} failed`);
if (failed) process.exit(1);
