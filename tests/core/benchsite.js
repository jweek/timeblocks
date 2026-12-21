// Timings for the home page. Each figure is the median of many runs after a warm-up.
// Run on its own: node core/benchsite.js from tests/
const os = require("os");
const { TimeBlocks, TBInterval } = require("timeblocks");

const YEAR = 365 * 86400;
const start = new Date(Date.UTC(2023, 0, 1));
const median = (list) => list.slice().sort((a, b) => a - b)[Math.floor(list.length / 2)];
const time = (fn, minRuns = 15, budgetMs = 1500) => {
  for (let i = 0; i < 3; i++) fn(); // warm-up
  const runs = [];
  const t0 = process.hrtime.bigint();
  while (runs.length < minRuns || Number(process.hrtime.bigint() - t0) / 1e6 < budgetMs) {
    const t = process.hrtime.bigint();
    fn();
    runs.push(Number(process.hrtime.bigint() - t) / 1e6);
    if (runs.length >= 2000) break;
  }
  return median(runs);
};
const fmt = (ms) => (ms < 1 ? ms.toFixed(2) : ms < 100 ? ms.toFixed(1) : ms.toFixed(0)) + " ms";

const schedules = [
  ["Work hours", "DW(1-5) AND T(9-17) - T(12-13)"],
  ["Thanksgiving", "M(nov) AND DW(thu) AND DM(22-28)"],
  ["Work hours, no holidays", "DW(1-5) AND T(9-17) - D(12/25) - D(1/1) - D(7/4) - D(11/22-11/28)"],
  ["Every other week", "R(2W, 1D, 2023/1/2)"],
];
const grids = [
  ["a year of days", TBInterval.DAY, 365],
  ["a year of hours", TBInterval.HOUR, 8760],
  ["a year of minutes", TBInterval.MINUTE, 525600],
];

console.log(`node ${process.version}, ${os.cpus()[0].model.trim()}, ${os.platform()}`);
console.log("zone UTC. median of many runs.\n");
const rows = [];
for (const [name, text] of schedules) {
  const parse = time(() => new TimeBlocks(text, { timeZone: "UTC" }), 50, 400);
  const tb = new TimeBlocks(text, { timeZone: "UTC" });
  const row = { name, parse };
  for (const [label, tick, count] of grids) {
    row[label] = time(() => tb.getRangeData(start, tick, count));
  }
  const next = time(() => tb.next(new Date(Date.UTC(2023, 0, 1)), 5 * 365 * 86400), 15, 600);
  const active = time(() => tb.isActive(new Date(Date.UTC(2023, 5, 1, 10))), 50, 300);
  row.next = next;
  row.active = active;
  rows.push(row);
  console.log(name.padEnd(26), "parse", fmt(parse).padStart(9), "|", grids.map(([l]) => `${l}: ${fmt(row[l])}`).join(" | "), "| next:", fmt(next), "| isActive:", fmt(active));
}
console.log("\nJSON " + JSON.stringify(rows.map((r) => ({ ...r }))));
