// The daylight saving cases, as data: [name, schedule, start [y, m, d] on the wall clock of ZONE, tick, count, expected ticks].
// Expected ticks are positions from 0, joined by commas. "" means none.
// dst.js runs them against the library and cli/conformance has them for every implementation.

const H = 3600, D = 86400;
const ZONE = "America/New_York";
const SPRING = [2023, 3, 12], FALL = [2023, 11, 5]; // clocks change at 2:00

const cases = [];
for (const [name, day] of [["spring", SPRING], ["fall", FALL]]) {
  const hourly = (s, expected) => cases.push([`${name} ${s} hourly`, s, day, H, 24, expected]);
  hourly("H(1)", "1");
  hourly("H(2)", "2");
  hourly("H(3)", "3");
  hourly("H(1-4)", "1,2,3");
  hourly("T(1:30-3:30)", "1,2,3");
  hourly("NOT H(2)", "0,1,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23");
  hourly("H(2) AND N(30)", "2");
  hourly("R(2H, 1H, 0:00)", "0,2,4,6,8,10,12,14,16,18,20,22");
  cases.push([`${name} DW(sun) daily`, "DW(sun)", [day[0], day[1], day[2] - 2], D, 5, "2"]);
  cases.push([`${name} H(2) daily`, "H(2)", [day[0], day[1], day[2] - 1], D, 3, "0,1,2"]);
  cases.push([`${name} H(2) AND NOT H(2) daily`, "H(2) AND NOT H(2)", [day[0], day[1], day[2] - 1], D, 3, ""]);
}
// weeks counted from a Monday must start on Mondays on both sides of the change
cases.push(["R(4W, 1W, 2023/5) daily", "R(4W, 1W, 2023/5)", [2023, 1, 1], D, 200,
  [8, 36, 64, 92, 120, 148, 176].flatMap((from) => Array.from({ length: 7 }, (_, i) => from + i)).join()]);
cases.push(["R(1D, 1H, 9:00) daily", "R(1D, 1H, 9:00)", [2023, 3, 10], D, 5, "0,1,2,3,4"]);

// spans are real time: [schedule, from, to, the spans], as instants in UTC, on the days the clocks change in 2027
const spanCases = [
  // the skipped 2:00 hour is in no span
  ["H(2)", "2027-03-14T05:00:00Z", "2027-03-14T09:00:00Z", []],
  ["H(1-4)", "2027-03-14T05:00:00Z", "2027-03-14T09:00:00Z", [["2027-03-14T06:00:00Z", "2027-03-14T08:00:00Z"]]],
  // the repeated 1:00 hour is on both times
  ["H(1) AND N(15)", "2027-11-07T04:00:00Z", "2027-11-07T08:00:00Z",
    [["2027-11-07T05:15:00Z", "2027-11-07T05:16:00Z"], ["2027-11-07T06:15:00Z", "2027-11-07T06:16:00Z"]]],
].map(([schedule, from, to, spans]) => ({
  schedule, zone: ZONE, from: Date.parse(from), to: Date.parse(to), max: 10, back: false,
  spans: spans.map((span) => span.map((text) => Date.parse(text))),
}));

module.exports = { ZONE, cases, spanCases };
