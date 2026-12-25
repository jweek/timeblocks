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

const { ZONES, random, pick, query, generate } = require("./pointcases");

for (const c of generate()) {
  const tb = new TimeBlocks(c.schedule, { timeZone: c.zone });
  const from = new Date(c.from);
  const gotNext = tb.next(from, c.within);
  const gotPrev = tb.prev(from, c.within);
  const label = `${c.zone} ${c.schedule} from ${iso(from)} within ${c.within}`;
  check(`next ${label}`, c.next === (gotNext && gotNext.getTime()), `want ${c.next === null ? null : iso(new Date(c.next))} got ${iso(gotNext)}`);
  check(`prev ${label}`, c.prev === (gotPrev && gotPrev.getTime()), `want ${c.prev === null ? null : iso(new Date(c.prev))} got ${iso(gotPrev)}`);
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
