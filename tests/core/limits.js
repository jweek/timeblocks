// A query that takes too many steps fails instead of running on.
const { TimeBlocks, TBLimitError } = require("timeblocks");

const never = "R(90N, 3H, 1/1 0:00:01, 1000) AND NOT Y(2030-2020) - NOT M(feb) OR NOT (R(3D, 1H, 2/27 9:30) + R(10S, 7S, 1/1 0:00) + NOT S(1))"; // a mix that is still worked out by hopping
const disjoint = "R(2S, 1S, 0:00:00) AND R(2S, 1S, 0:00:01)"; // solved without hopping
const MONTH = 2592000, YEAR = 31536000, DAY = 86400;
const run = (schedule, tick, count, options) => {
  const tb = new TimeBlocks(schedule, { timeZone: "UTC" });
  return tb.getRangeData(new Date(Date.UTC(2023, 0, 1)), tick, count, options);
};
const outcome = (fn) => {
  try {
    fn();
    return "completed";
  } catch (error) {
    return error instanceof TBLimitError ? "limit" : "threw: " + error.message;
  }
};

const checks = [
  ["default limit stops a runaway query", outcome(() => run(never, DAY, 3650)), "limit"],
  ["a small limit stops it sooner", outcome(() => run(never, DAY, 3650, { maxSteps: 1000 })), "limit"],
  ["two repeats that never overlap are solved directly", outcome(() => run(disjoint, YEAR, 100)), "completed"],
  ["Infinity turns the limit off", outcome(() => run(never, DAY, 30, { maxSteps: Infinity })), "completed"],
  ["an ordinary query is within the limit", outcome(() => run("DW(mon-fri) AND H(9-17)", DAY, 3650)), "completed"],
  ["a limit failure leaves the next query working", (() => {
    outcome(() => run(never, DAY, 3650));
    return outcome(() => run("DW(mon) AND H(9)", DAY, 365));
  })(), "completed"],
  ["the message says what happened", (() => {
    try { run(never, DAY, 3650); } catch (e) { return /too complex/.test(e.message) ? "ok" : e.message; }
    return "no error";
  })(), "ok"],
];

let failed = 0;
for (const [name, actual, expected] of checks) {
  if (actual !== expected) {
    failed++;
    console.log(`FAIL ${name}: expected ${expected} got ${actual}`);
  }
}
console.log(`limits: ${checks.length - failed} of ${checks.length} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
