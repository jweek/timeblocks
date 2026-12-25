// TBDuration reads and writes durations such as "1W + 1D" and adds them to a date on a zone's calendar.
const { TBZone } = require("timeblocks");
const load = require("./load");

const { TBDuration } = load("tbduration");

let checked = 0;
let failed = 0;
const eq = (name, got, want) => {
  checked++;
  if (got !== want) {
    failed++;
    console.log(`FAIL ${name}: ${JSON.stringify(got)} !== ${JSON.stringify(want)}`);
  }
};
const throws = (name, fn) => {
  checked++;
  try {
    fn();
    failed++;
    console.log(`FAIL ${name}: did not throw`);
  } catch (error) {
    if (error.name !== "TBError" && !/TBError/.test(error.constructor.name)) {
      failed++;
      console.log(`FAIL ${name}: threw ${error.constructor.name}`);
    }
  }
};
const written = (text) => TBDuration.parse(text).toString();

eq("weeks and days", written("1W + 1D"), "1W + 1D");
eq("three units", written("2Y + 3M + 1D"), "2Y + 3M + 1D");
eq("one term", written("6M"), "6M");
eq("words and spaces", written("1 year + 2 days"), "1Y + 2D");
eq("case and no spaces", written("1w+1d"), "1W + 1D");
eq("same unit added", written("1D + 2D"), "3D");
eq("any order is written largest first", written("1D + 1Y + 1H"), "1Y + 1D + 1H");
eq("months stay months", written("12 months"), "12M");
eq("minutes and seconds", written("30n + 15 seconds"), "30N + 15S");
eq("round trip", written(written("2Y + 3M + 1W + 1D + 1H + 1N + 1S")), "2Y + 3M + 1W + 1D + 1H + 1N + 1S");
eq("taking a term", written("1Y + 1M - 3D"), "1Y + 1M - 3D");
eq("taken terms go last", written("1Y - 3D + 1M"), "1Y + 1M - 3D");
eq("no spaces and words", written("1y+1month-3days"), "1Y + 1M - 3D");
eq("a taken unit larger than the added", written("1D + 1H - 1Y"), "1D + 1H - 1Y");
eq("taking cancels adding", written("2D - 1D"), "1D");
eq("taking everything leaves nothing", written("1D - 1D"), "");
eq("round trip with a taken term", written(written("2Y - 1W - 1S + 4D")), "2Y + 4D - 1W - 1S");
eq("of seconds", TBDuration.of(90061).toString(), "1D + 1H + 1N + 1S");
eq("of a week and a day", TBDuration.of(691200).toString(), "1W + 1D");

for (const bad of ["", "   ", "1", "W", "0D", "1X", "1D +", "+ 1D", "1.5D", "-1D", "1D 2H", "1D + + 1H", "1D -", "1D - - 1H", "- 1D", "1D - 0H", "1D + -3H"]) {
  throws(`bad text ${JSON.stringify(bad)}`, () => TBDuration.parse(bad));
}
throws("zero seconds", () => TBDuration.of(0));
throws("fraction of seconds", () => TBDuration.of(1.5));
try {
  TBDuration.parse("1D + 2Q");
} catch (error) {
  eq("the message names the unit", /"Q"/.test(error.message), true);
}

const utc = TBZone.of("UTC");
const ny = TBZone.of("America/New_York");
const at = (text) => new Date(text);
const add = (text, from, zone) => TBDuration.parse(text).addTo(at(from), zone).toISOString();

eq("a month and back three days", add("1Y + 1M - 3D", "2023-01-01T00:00:00Z", utc), "2024-01-29T00:00:00.000Z");
eq("taking a month first from the 31st", add("1M - 1D", "2023-01-31T00:00:00Z", utc), "2023-03-02T00:00:00.000Z");
eq("taking hours over fall back is wall hours", add("1D - 2H", "2023-11-04T16:00:00Z", ny), "2023-11-05T15:00:00.000Z");
eq("a week and a day", add("1W + 1D", "2023-01-01T00:00:00Z", utc), "2023-01-09T00:00:00.000Z");
eq("a month from the 31st overflows", add("1M", "2023-01-31T00:00:00Z", utc), "2023-03-03T00:00:00.000Z");
eq("a year from a leap day overflows", add("1Y", "2024-02-29T00:00:00Z", utc), "2025-03-01T00:00:00.000Z");
eq("years then months", add("1Y + 2M", "2023-11-15T00:00:00Z", utc), "2025-01-15T00:00:00.000Z");
eq("a leap year has 366 days", add("1Y", "2024-01-01T00:00:00Z", utc), "2025-01-01T00:00:00.000Z");
eq("a day over spring forward keeps the wall clock", add("1D", "2023-03-11T17:00:00Z", ny), "2023-03-12T16:00:00.000Z");
eq("24 hours over spring forward are 24 wall hours", add("24H", "2023-03-11T17:00:00Z", ny), "2023-03-12T16:00:00.000Z");
eq("a skipped wall clock moves to the jump", add("2H", "2023-03-12T05:00:00Z", ny), "2023-03-12T07:00:00.000Z");
eq("a day over fall back keeps the wall clock", add("1D", "2023-11-04T16:00:00Z", ny), "2023-11-05T17:00:00.000Z");
eq("a month in a zone", add("1M", "2023-01-15T17:00:00Z", ny), "2023-02-15T17:00:00.000Z");

console.log(`duration: ${checked} checks, ${failed} failed`);
process.exit(failed ? 1 : 0);
