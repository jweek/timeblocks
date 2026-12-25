// Daylight saving. The schedule is read in the zone set on the TimeBlocks, and every day
// counts as 24 hours on the wall clock. On the days the clocks change, results are
// the same as on any other day: the skipped 2:00 hour exists and the repeated 1:00
// hour counts once. The machine's own zone does not matter.
const { TimeBlocks } = require("timeblocks");

const { ZONE, cases: table } = require("./dstcases");

const ticks = (schedule, [y, m, d], tick, count) => {
  let tb;
  try {
    tb = new TimeBlocks(schedule, { timeZone: ZONE });
  } catch (error) {
    return "parse error: " + error.message;
  }
  const bits = tb.getRangeData(tb.toInstant(y, m, d), tick, count).bits;
  const on = [];
  for (let i = 0; i < count; i++) if (bits.get(i)) on.push(i);
  return on.join(",");
};

const cases = table.map(([name, schedule, start, tick, count, expected]) => [name, ticks(schedule, start, tick, count), expected]);

let failed = 0;
for (const [name, actual, expected] of cases) {
  if (actual !== expected) {
    failed++;
    console.log(`FAIL ${name}: expected [${expected}] got [${actual}]`);
  }
}
console.log(`daylight saving: ${cases.length - failed} of ${cases.length} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
