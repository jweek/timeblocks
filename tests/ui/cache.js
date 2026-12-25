// The cells of a scrubber row are made in chunks. They must equal the cells of one call over the
// whole range, and the cache must stay inside its budget.
const { TimeBlocks, TBZone, TBInterval, TBRangeData, TBBits } = require("timeblocks");
const load = require("./load");

const { ScrubComposite } = load("scrubcomposite");
const { ScrubCells } = load("scrubcells");
const { ScrubCache } = load("scrubcache");
const { ScrubChunk } = load("scrubchunk");
const { TBScrubRow } = load("tbscrubrow");
const { TBScrubLayer } = load("tbscrublayer");
const { TBDuration } = load("tbduration");

let checked = 0;
let failed = 0;
const check = (name, ok, detail = "") => {
  checked++;
  if (!ok) {
    failed++;
    console.log(`FAIL ${name} ${detail}`);
  }
};

// 1. every combination of modes against a plain reference
let seed = 7;
const random = (n) => (seed = (seed * 48271) % 2147483647) % n;
const MODES = ["over", "mask", "cut", "dim"];
for (let round = 0; round < 300; round++) {
  const count = 1 + random(4);
  const modes = Array.from({ length: count }, () => MODES[random(4)]);
  const size = 40;
  const bits = modes.map(() => Array.from({ length: size + 5 }, () => random(2)));
  const got = ScrubComposite.compose(modes, bits.map((b) => ({ get: (i) => b[i] })), 5, size);
  for (let i = 0; i < size; i++) {
    // the reference: walk up from the bottom layer
    let want = null;
    let dim = false;
    for (let l = count - 1; l >= 0; l--) {
      const on = bits[l][5 + i] === 1;
      if (modes[l] === "over" && on) { want = l; dim = false; }
      else if (modes[l] === "mask" && !on) { want = null; dim = false; }
      else if (modes[l] === "cut" && on) { want = null; dim = false; }
      else if (modes[l] === "dim" && !on && want !== null) dim = true;
    }
    if (got[i] !== (want === null ? ScrubChunk.OFF : want | (dim ? ScrubChunk.DIM : 0))) {
      check("compose", false, `${modes} at ${i}`);
      break;
    }
  }
  check("compose", true);
}
check("a lower layer shows through where the top is off", ScrubComposite.compose(["over", "over"], [{ get: () => 0 }, { get: () => 1 }], 0, 1)[0] === 1);
check("a mask draws nothing itself", ScrubComposite.compose(["mask", "over"], [{ get: () => 1 }, { get: () => 0 }], 0, 1)[0] === ScrubChunk.OFF);
{
  // A dims B: [A dim, B over]. B off is clear, B on with A off is dimmed, both on is solid
  const rows = [[0, 0], [0, 1], [1, 0], [1, 1]];
  const got = rows.map(([a, b]) => ScrubComposite.compose(["dim", "over"], [{ get: () => a }, { get: () => b }], 0, 1)[0]);
  check("dim: B off is clear", got[0] === ScrubChunk.OFF && got[2] === ScrubChunk.OFF);
  check("dim: B on, A off is dimmed", got[1] === (1 | ScrubChunk.DIM));
  check("dim: both on is solid", got[3] === 1);
}

// 2. cells land where the library puts its ticks
const zoneNames = ["UTC", "America/New_York", "Australia/Lord_Howe", "Asia/Kolkata"];
const ticks = [1, 60, 3600, 6 * 3600, 86400, 7 * 86400, TBInterval.MONTH, 3 * TBInterval.MONTH, TBInterval.YEAR];
const at = (zone, y, m, d, h = 0) => new Date(zone.instantMs(Date.UTC(y, m - 1, d, h) / 1000));
for (const name of zoneNames) {
  const zone = TBZone.of(name);
  for (const tick of ticks) {
    for (const start of [at(zone, 2023, 1, 31, 12), at(zone, 2023, 3, 11, 20), at(zone, 2023, 10, 28, 1)]) {
      const cells = new ScrubCells(zone, start.getTime(), tick);
      const range = new TBRangeData(start, tick, new TBBits(60), name);
      let same = true;
      for (let i = 0; i < 60; i++) if (cells.instantAt(i).getTime() !== range.tickStart(i).getTime()) same = false;
      check(`cells in ${name} at tick ${tick} from ${start.toISOString()}`, same);
      for (const i of [0, 1, 17, 59]) {
        if (cells.indexOf(range.tickStart(i)) !== i) check(`index of cell ${i} in ${name} at ${tick}`, false);
      }
    }
  }
}
const nyZone = TBZone.of("America/New_York");
const monthly = new ScrubCells(nyZone, at(nyZone, 2023, 1, 31, 12).getTime(), TBInterval.MONTH);
check("a month tick from the 31st drifts as the library does", monthly.instantAt(1).getTime() === new TBRangeData(at(nyZone, 2023, 1, 31, 12), TBInterval.MONTH, new TBBits(3), "America/New_York").tickStart(1).getTime());
check("count before an end", new ScrubCells(TBZone.of("UTC"), Date.UTC(2023, 0, 1), 86400).countBefore(Date.UTC(2024, 0, 1)) === 365);
check("a part of a tick counts", new ScrubCells(TBZone.of("UTC"), Date.UTC(2023, 0, 1), 86400).countBefore(Date.UTC(2023, 0, 1, 1)) === 1);

// 3. chunks equal one call over the whole range
const schedules = [
  "DW(mon-fri) AND H(9-17)",
  "H(2) OR M(mar, nov) - DM(1-10)",
  "R(3H, 1H, 2023/1/1, 400) OR DM(31)",
  "NOT D(3/12) AND N(0-30)",
  "S(5-8) OR R(7N, 2N, 2023/1/1)",
];
const configs = [
  ["UTC", 1, 3, 2023, 1, 1, 0, 1700],
  ["UTC", 60, 3, 2023, 1, 1, 0, 1700],
  ["America/New_York", 3600, 0, 2023, 2, 18, 18, 1800], // a chunk edge falls on the skipped hour
  ["America/New_York", 3600, 0, 2023, 10, 20, 0, 1800], // and over the repeated hour
  ["America/New_York", 86400, 0, 2023, 1, 31, 12, 1800],
  ["Australia/Lord_Howe", 1800, 0, 2023, 3, 20, 0, 1800], // a half hour shift
  ["Europe/London", 7 * 86400, 0, 2023, 1, 5, 0, 1300],
  ["UTC", TBInterval.MONTH, 0, 2000, 1, 31, 0, 1300],
  ["America/New_York", 2 * TBInterval.MONTH, 0, 1999, 12, 31, 12, 1300],
  ["UTC", TBInterval.YEAR, 0, 1800, 2, 29, 0, 1200],
];
for (const [zoneName, tick, , y, m, d, h, total] of configs) {
  const zone = TBZone.of(zoneName);
  const start = at(zone, y, m, d, h);
  for (const text of schedules) {
    // keep the 1-second queries cheap: the library gives each query a step budget
    const tb = new TimeBlocks(text, { timeZone: zoneName });
    let whole;
    try {
      whole = tb.getRangeData(start, tick, total).bits;
    } catch (error) {
      continue;
    }
    const cells = new ScrubCells(zone, start.getTime(), tick);
    const cache = new ScrubCache(new TBScrubRow("r", [new TBScrubLayer(tb)]), cells, total, 100000);
    cache.show(0, total - 1);
    let wrong = -1;
    for (let i = 0; i < total; i++) {
      if ((cache.cellAt(i) !== ScrubChunk.OFF) !== !!whole.get(i)) {
        wrong = i;
        break;
      }
    }
    check(`chunks equal one call: ${zoneName} tick ${tick} ${JSON.stringify(text)}`, wrong < 0, `first difference at cell ${wrong}`);
  }
}

// 4. the budget and what is forgotten first
{
  const zone = TBZone.of("UTC");
  const tb = new TimeBlocks("H(9-17)", { timeZone: "UTC" });
  const cells = new ScrubCells(zone, Date.UTC(2023, 0, 1), 3600);
  const total = 100 * ScrubChunk.SIZE;
  const cache = new ScrubCache(new TBScrubRow("r", [new TBScrubLayer(tb)]), cells, total, 2 * ScrubChunk.SIZE);
  const S = ScrubChunk.SIZE;
  cache.show(0, 10);
  cache.show(2 * S, 2 * S + 10);
  cache.show(4 * S, 4 * S + 10);
  check("past the budget the farthest chunk goes", cache.kept.join() === "2,4", cache.kept.join());
  check("the budget holds", cache.size <= 2 * S, String(cache.size));
  cache.show(50 * S, 50 * S + 10);
  check("a jump forgets the old view first", !cache.kept.includes(0) && cache.kept.includes(50), cache.kept.join());
  cache.show(49 * S, 51 * S);
  check("the view is kept even over budget", [49, 50, 51].every((c) => cache.kept.includes(c)), cache.kept.join());
  check("only what the view needs is over", cache.size === 3 * S, String(cache.size));
  cache.show(99 * S, total - 1);
  check("the last chunk can be the end", cache.cellAt(total - 1) !== undefined && cache.kept.includes(99));
  check("past the end is off", cache.cellAt(total) === ScrubChunk.OFF && cache.cellAt(-1) === ScrubChunk.OFF);
}

// 5. a hundred years of seconds, scrolled from the middle to both ends
{
  const zone = TBZone.of("UTC");
  const start = new Date(Date.UTC(1950, 0, 1));
  const end = TBDuration.parse("100Y").addTo(start, zone);
  const cells = new ScrubCells(zone, start.getTime(), 1);
  const total = cells.countBefore(end.getTime());
  check("a hundred years of seconds", total === Math.round((end.getTime() - start.getTime()) / 1000), String(total));
  const tb = new TimeBlocks("DW(mon-fri) AND H(9-17)", { timeZone: "UTC" });
  const cache = new ScrubCache(new TBScrubRow("r", [new TBScrubLayer(tb)]), cells, total, 5000);
  let most = 0;
  const middle = Math.floor(total / 2);
  for (const first of [middle, middle + 3000, 0, total - 300, middle, 12345678]) {
    cache.show(first, Math.min(first + 299, total - 1));
    most = Math.max(most, cache.size);
  }
  check("the cache stays near its budget over a hundred years", most <= 5000 + ScrubChunk.SIZE, String(most));
  const noon = Date.UTC(1950 + 50, 0, 3, 10) / 1000 - Date.UTC(1950, 0, 1) / 1000;
  cache.show(noon, noon);
  check("a cell far in is right", (cache.cellAt(noon) !== ScrubChunk.OFF) === tb.isActive(new Date(Date.UTC(2000, 0, 3, 10))));
}

console.log(`cache: ${checked} checks, ${failed} failed`);
process.exit(failed ? 1 : 0);
