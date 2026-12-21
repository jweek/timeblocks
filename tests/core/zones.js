// Time zones: the zone set on a TimeBlocks, wall clock and instant conversion, the ticks of
// clock-change days, tick intervals and limits. The machine's own zone must not matter.
const { spawnSync } = require("child_process");

// ---- the child processes: run this file with the machine's zone set to something else
if (process.argv[2] === "machine") {
  process.env.TZ = process.argv[3];
  const { TimeBlocks } = require("timeblocks");
  const query = "DW(mon-fri) AND T(9-17) OR R(5H, 1H, 2:00) - D(3/12)";
  const tb = new TimeBlocks(query, { timeZone: "UTC" });
  const bits = tb.getRangeData(new Date(Date.UTC(2023, 2, 1)), 3600, 24 * 40).bits;
  let out = "";
  for (let i = 0; i < 24 * 40; i++) out += bits.get(i) ? 1 : 0;
  console.log(JSON.stringify({ defaultZone: new TimeBlocks("ALL").timeZone, bits: out }));
  process.exit(0);
}
if (process.argv[2] === "today") {
  // a machine whose "today" is the day the clocks skip 2:00
  process.env.TZ = "America/New_York";
  const RealDate = Date;
  global.Date = class extends RealDate {
    constructor(...a) {
      if (a.length) super(...a);
      else super(2023, 2, 12, 12);
    }
    static now() {
      return new RealDate(2023, 2, 12, 12).getTime();
    }
  };
  const { TimeBlocks } = require("timeblocks");
  const tb = new TimeBlocks("T(2:30-4:30)", { timeZone: "America/New_York" });
  const bits = tb.getRangeData(tb.toInstant(2023, 1, 5), 3600, 24).bits;
  const on = [];
  for (let i = 0; i < 24; i++) if (bits.get(i)) on.push(i);
  console.log(on.join());
  process.exit(0);
}

const { TimeBlocks, TBError, TBLimitError, TBInterval } = require("timeblocks");

let failed = 0;
let count = 0;
const check = (name, ok, detail = "") => {
  count++;
  if (!ok) {
    failed++;
    console.log(`FAIL ${name} ${detail}`);
  }
};
const iso = (date) => date.toISOString().replace(".000Z", "Z");
const throwsKind = (fn, kind) => {
  try {
    fn();
  } catch (error) {
    return error instanceof kind;
  }
  return false;
};

const ZONES = ["America/New_York", "Australia/Sydney", "Australia/Lord_Howe", "Asia/Tokyo", "UTC"];
// [zone, year, month, day, hour, minute, expected instant, what]
const instants = [
  ["America/New_York", 2023, 3, 12, 1, 59, "2023-03-12T06:59:00Z", "just before the skip"],
  ["America/New_York", 2023, 3, 12, 2, 30, "2023-03-12T07:30:00Z", "skipped time moves forward 1 hour"],
  ["America/New_York", 2023, 3, 12, 3, 0, "2023-03-12T07:00:00Z", "just after the skip"],
  ["America/New_York", 2023, 11, 5, 1, 30, "2023-11-05T05:30:00Z", "repeated time takes the earlier"],
  ["America/New_York", 2023, 11, 5, 2, 0, "2023-11-05T07:00:00Z", "after the repeat"],
  ["Australia/Sydney", 2023, 10, 1, 2, 30, "2023-09-30T16:30:00Z", "Sydney skip"],
  ["Australia/Sydney", 2023, 4, 2, 2, 30, "2023-04-01T15:30:00Z", "Sydney repeat"],
  ["Australia/Lord_Howe", 2023, 10, 1, 2, 15, "2023-09-30T15:45:00Z", "skip of 30 minutes"],
  ["Australia/Lord_Howe", 2023, 4, 2, 1, 45, "2023-04-01T14:45:00Z", "repeat of 30 minutes"],
  ["Asia/Tokyo", 2023, 1, 1, 9, 0, "2023-01-01T00:00:00Z", "Tokyo"],
  ["UTC", 2023, 1, 1, 9, 0, "2023-01-01T09:00:00Z", "UTC"],
];
for (const [zone, y, m, d, h, n, want, what] of instants) {
  const tb = new TimeBlocks("ALL", { timeZone: zone });
  check(`toInstant ${zone} ${what}`, iso(tb.toInstant(y, m, d, h, n)) === want, `got ${iso(tb.toInstant(y, m, d, h, n))}`);
}

// every existing wall clock comes back as itself, and the skipped ones come back moved by the skip
const SKIP = { "America/New_York": 60, "Australia/Sydney": 60, "Australia/Lord_Howe": 30, "Asia/Tokyo": 0, UTC: 0 };
const DAYS = {
  "America/New_York": [[2023, 3, 12], [2023, 11, 5], [2023, 6, 1]],
  "Australia/Sydney": [[2023, 10, 1], [2023, 4, 2], [2023, 6, 1]],
  "Australia/Lord_Howe": [[2023, 10, 1], [2023, 4, 2], [2023, 6, 1]],
  "Asia/Tokyo": [[2023, 3, 12], [2023, 11, 5]],
  UTC: [[2023, 3, 12], [2023, 11, 5]],
};
for (const zone of ZONES) {
  const tb = new TimeBlocks("ALL", { timeZone: zone });
  for (const [y, m, d] of DAYS[zone]) {
    let moved = 0;
    let bad = "";
    for (let minute = 0; minute < 1440; minute++) {
      const h = Math.floor(minute / 60);
      const n = minute % 60;
      const back = tb.wallClock(tb.toInstant(y, m, d, h, n, 0));
      const wall = back.year * 1e8 + back.month * 1e6 + back.day * 1e4 + back.hour * 100 + back.minute;
      const asked = y * 1e8 + m * 1e6 + d * 1e4 + h * 100 + n;
      if (wall !== asked) {
        moved++;
        const shifted = (back.hour * 60 + back.minute) - minute;
        if (shifted !== SKIP[zone]) bad = `${h}:${n} moved ${shifted} minutes`;
      }
    }
    check(`wall clock round trip ${zone} ${y}-${m}-${d}`, !bad, bad);
    const expectedMoved = ([3, 10].includes(m) && d === (zone === "America/New_York" ? 12 : 1) && SKIP[zone]) ? SKIP[zone] : 0;
    check(`skipped minutes ${zone} ${y}-${m}-${d}`, moved === expectedMoved, `${moved} moved, expected ${expectedMoved}`);
  }
}

// the wall clock of an instant
{
  const tb = new TimeBlocks("ALL", { timeZone: "Asia/Tokyo" });
  const w = tb.wallClock(new Date(Date.UTC(2023, 0, 1, 0, 0, 0)));
  check("wallClock fields", w.year === 2023 && w.month === 1 && w.day === 1 && w.hour === 9 && w.minute === 0 && w.weekday === 7, JSON.stringify(w));
  check("wallClock weekday Monday is 1", new TimeBlocks("ALL", { timeZone: "UTC" }).wallClock(new Date(Date.UTC(2023, 0, 2))).weekday === 1);
}

// hourly ticks over a clock-change day
for (const zone of ["America/New_York", "Australia/Sydney", "Australia/Lord_Howe"]) {
  const tb = new TimeBlocks("ALL", { timeZone: zone });
  const [skip, repeat] = DAYS[zone];
  const tickLengths = (day, interval, count) => {
    const rd = tb.getRangeData(tb.toInstant(...day), interval, count);
    return Array.from({ length: count }, (_, i) => (rd.tickEnd(i) - rd.tickStart(i)) / 60000);
  };
  const skipped = tickLengths(skip, 1800, 48);
  const repeated = tickLengths(repeat, 1800, 48);
  const total = (lengths) => lengths.reduce((a, b) => a + b, 0);
  check(`${zone} skip day has 24 hours of ticks`, total(skipped) === 1440 - SKIP[zone], `${total(skipped)} minutes`);
  check(`${zone} skip day has one empty tick per ${SKIP[zone]} minutes`, skipped.filter((l) => l === 0).length === SKIP[zone] / 30, skipped.join());
  check(`${zone} repeat day has 24 hours of ticks`, total(repeated) === 1440 + SKIP[zone], `${total(repeated)} minutes`);
  check(`${zone} repeat day ticks`, repeated.length === 48 && repeated.every((l) => l >= 30), repeated.join());
}
{
  // hourly in New York: 24 ticks, the 2:00 tick is empty, the 1:00 tick of the repeat covers two hours
  const tb = new TimeBlocks("ALL", { timeZone: "America/New_York" });
  const spring = tb.getRangeData(tb.toInstant(2023, 3, 12), 3600, 24);
  check("hourly spring: 24 ticks", spring.getTickCount() === 24);
  check("hourly spring: 2:00 tick is empty", spring.tickStart(2).getTime() === spring.tickEnd(2).getTime());
  check("hourly spring: day ends at midnight", iso(spring.getEndDate()) === "2023-03-13T04:00:00Z", iso(spring.getEndDate()));
  const fall = tb.getRangeData(tb.toInstant(2023, 11, 5), 3600, 24);
  check("hourly fall: the 1:00 tick covers two hours", fall.tickEnd(1) - fall.tickStart(1) === 7200000);
  check("hourly fall: day ends at midnight", iso(fall.getEndDate()) === "2023-11-06T05:00:00Z", iso(fall.getEndDate()));
}

// the same query gives the same bits in any zone, with different instants
{
  const query = "DW(mon-fri) AND T(9-17) OR R(5H, 1H, 2:00) - D(3/12)";
  const bitsIn = (zone) => {
    const tb = new TimeBlocks(query, { timeZone: zone });
    const rd = tb.getRangeData(tb.toInstant(2023, 3, 1), 3600, 24 * 40);
    let out = "";
    for (let i = 0; i < rd.getTickCount(); i++) out += rd.bits.get(i) ? 1 : 0;
    return { out, rd };
  };
  const base = bitsIn("UTC");
  for (const zone of ["America/New_York", "Asia/Tokyo", "Australia/Lord_Howe"]) {
    const other = bitsIn(zone);
    check(`same bits in ${zone}`, other.out === base.out);
    check(`different instants in ${zone}`, other.rd.startDate.getTime() !== base.rd.startDate.getTime());
  }
}

// ranges and isActive agree with the bits
{
  let seed = 7;
  const random = (n) => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) % n);
  const hours = () => `H(${random(24)}-${1 + random(23)})`;
  for (const zone of ZONES) {
    const tb0 = new TimeBlocks("ALL", { timeZone: zone });
    for (const day of DAYS[zone]) {
      for (let k = 0; k < 15; k++) {
        const query = [hours(), hours(), hours()].join(" " + ["OR", "AND", "-"][random(3)] + " ");
        const tb = new TimeBlocks(query, { timeZone: zone });
        const rd = tb.getRangeData(tb0.toInstant(...day), 3600, 24);
        const on = Array.from({ length: 24 }, (_, i) => rd.bits.get(i));
        let bad = "";
        for (let i = 0; i < 24; i++) {
          if (rd.tickStart(i).getTime() === rd.tickEnd(i).getTime()) continue; // a skipped hour
          if (rd.tickIndex(rd.tickStart(i)) !== i) bad = `tickIndex of tick ${i}`;
          if (rd.isActive(rd.tickStart(i)) !== on[i]) bad = `isActive of tick ${i}`;
        }
        const runs = [];
        for (let i = 0; i < 24; i++) if (on[i] && !on[i - 1]) runs.push(i);
        const ranges = rd.getActiveRanges();
        if (ranges.length !== runs.length) bad = bad || `${ranges.length} ranges for ${runs.length} runs`;
        ranges.forEach((range, r) => {
          if (range.startDate.getTime() !== rd.tickStart(runs[r]).getTime()) bad = bad || `range ${r} start`;
          let last = runs[r];
          while (on[last + 1]) last++;
          if (range.endDate.getTime() !== rd.tickEnd(last).getTime()) bad = bad || `range ${r} end`;
        });
        check(`ranges and isActive ${zone} ${day.join("-")} ${query}`, !bad, bad);
      }
    }
  }
  // a run followed by one off tick, and a run that ends on the last tick
  const tb = new TimeBlocks("H(0-2) OR H(3-4) OR H(23)", { timeZone: "UTC" }); // 0,1,2,3 on... see below
  const rd = new TimeBlocks("H(1) OR H(3) OR H(4) OR H(23)", { timeZone: "UTC" }).getRangeData(new Date(Date.UTC(2023, 0, 1)), 3600, 24);
  const ranges = rd.getActiveRanges().map((r) => `${r.startDate.getUTCHours()}-${r.endDate.getUTCHours()}`);
  check("a run before one off tick is kept", ranges.join() === "1-2,3-5,23-0", ranges.join());
  check("isActive of one date", rd.isActive(new Date(Date.UTC(2023, 0, 1, 1, 30))) && !rd.isActive(new Date(Date.UTC(2023, 0, 1, 2, 30))));
  check("isActive ignores what is outside the ticks", rd.isActive(new Date(Date.UTC(2022, 11, 1)), new Date(Date.UTC(2023, 0, 1, 1, 10))));
  check("isActive after the ticks is false", !rd.isActive(new Date(Date.UTC(2023, 5, 1))));
  check("isActive from after to throws", throwsKind(() => rd.isActive(new Date(Date.UTC(2023, 0, 2)), new Date(Date.UTC(2023, 0, 1))), TBError));
  check("tickIndex outside is -1", rd.tickIndex(new Date(Date.UTC(2023, 0, 2))) === -1 && rd.tickIndex(new Date(Date.UTC(2022, 0, 2))) === -1);
  void tb;
}

// tick intervals: any whole number of seconds
{
  const tb = new TimeBlocks("ALL", { timeZone: "UTC" });
  const start = new Date(Date.UTC(2023, 0, 1));
  const length = (interval) => {
    const rd = tb.getRangeData(start, interval, 3);
    return [rd.tickEnd(0) - rd.tickStart(0), rd.tickStart(1) - rd.startDate, rd.tickStart(2) - rd.startDate];
  };
  check("7 second ticks", length(7).join() === "7000,7000,14000", length(7).join());
  check("10 day ticks", length(864000)[0] === 10 * 86400000);
  check("2 hour ticks", length(7200)[0] === 7200000);
  check("45 day ticks are 45 days", length(45 * 86400)[0] === 45 * 86400000);
  const quarter = tb.getRangeData(start, TBInterval.M3, 3);
  check("3 month ticks step the calendar", iso(quarter.tickStart(1)) === "2023-04-01T00:00:00Z" && iso(quarter.tickStart(2)) === "2023-07-01T00:00:00Z");
  const years = tb.getRangeData(start, TBInterval.Y2, 2);
  check("2 year ticks step the calendar", iso(years.tickStart(1)) === "2025-01-01T00:00:00Z", iso(years.tickStart(1)));
  const month = tb.getRangeData(new Date(Date.UTC(2023, 0, 31)), TBInterval.MONTH, 3);
  check("a month from the 31st overflows", iso(month.tickStart(1)) === "2023-03-03T00:00:00Z", iso(month.tickStart(1)));
  for (const bad of [0, 1.5, -60, NaN, "60", null]) {
    check(`interval ${JSON.stringify(bad)} throws`, throwsKind(() => tb.getRangeData(start, bad, 3), TBError));
  }
}

// limits and arguments
{
  const tb = new TimeBlocks("ALL", { timeZone: "UTC" });
  const start = new Date(Date.UTC(2023, 0, 1));
  check("tickCount over maxTicks throws TBLimitError", throwsKind(() => tb.getRangeData(start, 86400, 1000001), TBLimitError));
  check("maxTicks can be lowered", throwsKind(() => tb.getRangeData(start, 86400, 11, { maxTicks: 10 }), TBLimitError));
  check("maxTicks Infinity", tb.getRangeData(start, 86400, 1000001, { maxTicks: Infinity }).getTickCount() === 1000001);
  for (const bad of [0, 1.5, -1, NaN]) {
    check(`tickCount ${bad} throws`, throwsKind(() => tb.getRangeData(start, 86400, bad), TBError));
  }
  check("an invalid Date throws", throwsKind(() => tb.getRangeData(new Date(NaN), 86400, 2), TBError));
  check("a string is not a Date", throwsKind(() => tb.getRangeData("2023-01-01", 86400, 2), TBError));
  const withMs = tb.getRangeData(new Date(Date.UTC(2023, 0, 1, 0, 0, 0, 789)), 86400, 2);
  check("milliseconds are dropped", withMs.startDate.getTime() % 1000 === 0);
  check("an unknown zone throws", throwsKind(() => new TimeBlocks("ALL", { timeZone: "Mars/Base" }), TBError));
  for (const args of [[2023, 13, 1], [2023, 2, 30], [2023, 1, 1, 24], [2023, 1, 1, 0, 60], [2023, 1, 1.5], [2023, 0, 1]]) {
    check(`toInstant ${args} throws`, throwsKind(() => tb.toInstant(...args), TBError));
  }
  check("tickStart out of range throws", throwsKind(() => tb.getRangeData(start, 86400, 2).tickStart(2), TBError));
  check("a date past the range of Date throws", throwsKind(() => tb.getRangeData(new Date(8.64e15 - 86400000), 86400 * 1000, 2).tickEnd(1), TBError));
  const copy = tb.getRangeData(start, 86400, 2).clone();
  check("clone keeps the zone", copy.timeZone === "UTC" && copy.getTickCount() === 2);
}

// the machine's own zone and date do not matter
{
  const results = ["UTC", "Asia/Tokyo", "America/New_York", "Australia/Lord_Howe"].map((zone) => {
    const run = spawnSync(process.execPath, [__filename, "machine", zone], { encoding: "utf8" });
    return { zone, text: run.stdout.trim(), error: run.stderr };
  });
  const parsed = results.map((r) => {
    try {
      return { zone: r.zone, ...JSON.parse(r.text) };
    } catch {
      return { zone: r.zone, bits: "unreadable " + r.text + r.error };
    }
  });
  check("same bits whatever the machine's zone", parsed.every((p) => p.bits === parsed[0].bits), parsed.map((p) => p.zone + ":" + p.bits.slice(0, 20)).join(" "));
  check("the default zone is the machine's", parsed.every((p) => p.defaultZone === p.zone), parsed.map((p) => p.zone + "=" + p.defaultZone).join(" "));
  const today = spawnSync(process.execPath, [__filename, "today"], { encoding: "utf8" });
  check("T(2:30-4:30) does not depend on today's date", today.stdout.trim() === "2,3,4", today.stdout.trim() + today.stderr);
}

console.log(`zones: ${count - failed} of ${count} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
