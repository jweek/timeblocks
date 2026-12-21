// isActive, next and prev against a second by second scan, in five zones, over clock changes.
const { TimeBlocks, TBError, TBLimitError } = require("timeblocks");

let failed = 0;
let count = 0;
const check = (name, ok, detail = "") => {
  count++;
  if (!ok) {
    failed++;
    console.log(`FAIL ${name} ${detail}`);
  }
};
const iso = (d) => (d === null ? "null" : d.toISOString().replace(".000Z", "Z"));
const throwsKind = (fn, kind) => {
  try {
    fn();
  } catch (error) {
    return error instanceof kind;
  }
  return false;
};

let seed = 20261220;
const random = (n) => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) % n);
const pick = (list) => list[random(list.length)];

const ZONES = ["America/New_York", "Australia/Sydney", "Australia/Lord_Howe", "Asia/Tokyo", "UTC"];
// the days the clocks change in each zone, and an ordinary day
const CHANGES = {
  "America/New_York": [[2023, 3, 12], [2023, 11, 5], [2023, 6, 20]],
  "Australia/Sydney": [[2023, 10, 1], [2023, 4, 2], [2023, 6, 20]],
  "Australia/Lord_Howe": [[2023, 10, 1], [2023, 4, 2], [2023, 6, 20]],
  "Asia/Tokyo": [[2023, 3, 12], [2023, 11, 5], [2023, 6, 20]],
  UTC: [[2023, 3, 12], [2023, 11, 5], [2023, 6, 20]],
};
const leaf = () =>
  pick([
    () => `H(${random(24)})`,
    () => `H(${random(24)}-${random(24)})`,
    () => `N(${random(60)})`,
    () => `S(${random(60)})`,
    () => {
      const m = random(60);
      return `T(${random(24)}:${m}-${random(24)}:${(m + 1 + random(59)) % 60})`;
    },
    () => `DW(${1 + random(7)})`,
    () => `RDM(${1 + random(31)}-${1 + random(31)})`,
    () => `R(${1 + random(4)}H, 1H, ${random(24)}:00)`,
    () => `H(2) AND N(${random(60)})`,
    () => `H(1) AND S(${random(60)})`,
  ])();
const query = () => leaf() + pick([" OR ", " AND ", " - "]) + leaf() + (random(2) ? pick([" OR ", " - "]) + leaf() : "");

// a second by second scan of the instants of a window, from the one-second ticks
const scan = (tb, from, to) => {
  // the instants in [from, to] in seconds that are on, in order
  const out = [];
  const total = to - from + 1;
  for (let at = 0; at < total; at += 3600) {
    const n = Math.min(3600, total - at);
    // ticks of one second from an instant are on the wall clock, so ask for one instant at a time
    for (let i = 0; i < n; i++) {
      if (tb.isActive(new Date((from + at + i) * 1000))) out.push(from + at + i);
    }
  }
  return out;
};

for (const zone of ZONES) {
  for (const day of CHANGES[zone]) {
    for (let k = 0; k < 14; k++) {
      const text = query();
      const tb = new TimeBlocks(text, { timeZone: zone });
      const dayStart = tb.toInstant(...day).getTime() / 1000;
      // a window of about two days around the change, scanned once
      const windowFrom = dayStart - 6 * 3600;
      const windowTo = dayStart + 36 * 3600;
      const on = scan(tb, windowFrom, windowTo);
      for (let q = 0; q < 6; q++) {
        const within = pick([1, 2, 59, 3600, 4 * 3600, 10 * 3600]);
        // the whole window of the query stays inside what was scanned
        const start = windowFrom + within + random(windowTo - windowFrom - 2 * within);
        const wantNext = on.find((t) => t > start && t <= start + within);
        const gotNext = tb.next(new Date(start * 1000 + 250), within);
        const wantPrev = [...on].reverse().find((t) => t < start && t >= start - within);
        const gotPrev = tb.prev(new Date(start * 1000 + 250), within);
        const label = `${zone} ${day.join("-")} ${text} from ${iso(new Date(start * 1000))} within ${within}`;
        check(`next ${label}`, (wantNext === undefined ? null : wantNext * 1000) === (gotNext && gotNext.getTime()), `want ${wantNext === undefined ? null : iso(new Date(wantNext * 1000))} got ${iso(gotNext)}`);
        check(`prev ${label}`, (wantPrev === undefined ? null : wantPrev * 1000) === (gotPrev && gotPrev.getTime()), `want ${wantPrev === undefined ? null : iso(new Date(wantPrev * 1000))} got ${iso(gotPrev)}`);
      }
    }
  }
}

// H(2) on the day the clocks skip 2:00 comes back as the next day's 2:00
{
  const tb = new TimeBlocks("H(2) AND N(0) AND S(0)", { timeZone: "America/New_York" });
  const got = tb.next(tb.toInstant(2023, 3, 12, 0, 0, 0), 3 * 86400);
  check("H(2) on a skip day returns the next day", iso(got) === iso(tb.toInstant(2023, 3, 13, 2, 0, 0)), iso(got));
  const wall = tb.wallClock(got);
  check("H(2) on a skip day is at 2:00", wall.day === 13 && wall.hour === 2);
}
// on the day 1:00 repeats, next returns both 1:00 instants in order
{
  const tb = new TimeBlocks("H(1) AND N(0) AND S(0)", { timeZone: "America/New_York" });
  const first = tb.next(tb.toInstant(2023, 11, 5, 0, 0, 0), 86400);
  const second = tb.next(first, 86400);
  const third = tb.next(second, 86400);
  check("1:00 repeats: two instants", iso(first) === "2023-11-05T05:00:00Z" && iso(second) === "2023-11-05T06:00:00Z", iso(first) + " " + iso(second));
  check("1:00 repeats: then the next day", iso(third) === "2023-11-06T06:00:00Z", iso(third));
  const back = tb.prev(third, 86400 * 2);
  check("prev goes back through the repeat", iso(back) === "2023-11-05T06:00:00Z" && iso(tb.prev(back, 86400)) === "2023-11-05T05:00:00Z");
}
// a schedule that never matches returns null, quickly
{
  const tb = new TimeBlocks("Y(2000)", { timeZone: "UTC" });
  const t0 = Date.now();
  check("Y(2000) from 2023 is null", tb.next(new Date(Date.UTC(2023, 0, 1))) === null);
  check("Y(2000) forward within a day is null", tb.next(new Date(Date.UTC(2023, 0, 1)), 86400) === null);
  check("prev finds Y(2000)", iso(tb.prev(new Date(Date.UTC(2023, 0, 1)), 31536000 * 30)) === "2000-12-31T23:59:59Z");
  check("Y(2000) is quick", Date.now() - t0 < 3000, `${Date.now() - t0} ms`);
}
// isActive agrees with a one second tick
{
  for (const zone of ZONES) {
    for (let k = 0; k < 20; k++) {
      const tb = new TimeBlocks(query(), { timeZone: zone });
      const at = new Date(Date.UTC(2023, random(12), 1 + random(28), random(24), random(60), random(60)));
      const bit = tb.getRangeData(at, 1, 1).bits.get(0);
      check(`isActive agrees with a tick ${zone} ${tb.schedule}`, tb.isActive(at) === bit);
    }
  }
}
// arguments and limits
{
  const tb = new TimeBlocks("S(0)", { timeZone: "UTC" });
  const at = new Date(Date.UTC(2023, 0, 1, 0, 0, 30));
  for (const bad of [0, -1, 1.5, NaN, "5", null]) {
    check(`within ${JSON.stringify(bad)} throws`, throwsKind(() => tb.next(at, bad), TBError) && throwsKind(() => tb.prev(at, bad), TBError));
  }
  check("next is strict", iso(tb.next(new Date(Date.UTC(2023, 0, 1, 0, 1, 0)))) === "2023-01-01T00:02:00Z");
  check("prev is strict", iso(tb.prev(new Date(Date.UTC(2023, 0, 1, 0, 1, 0)))) === "2023-01-01T00:00:00Z");
  check("an invalid Date throws", throwsKind(() => tb.next(new Date(NaN)), TBError));
  const hard = new TimeBlocks("R(90N, 3H, 1/1 0:00:01, 1000) AND NOT Y(2030-2020) - NOT M(feb) OR NOT (R(3D, 1H, 2/27 9:30) + R(10S, 7S, 1/1 0:00) + NOT S(1))", { timeZone: "UTC" });
  check("maxSteps applies", throwsKind(() => hard.next(at, 31536000, { maxSteps: 10 }), TBLimitError));
}

console.log(`point queries: ${count - failed} of ${count} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
