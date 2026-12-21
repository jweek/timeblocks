// RDM counts days back from the last day of the month: the last such weekday, every month, 1900 to 2200.
const { TimeBlocks } = require("timeblocks");

let count = 0;
let failed = 0;
const check = (name, ok, detail = "") => {
  count++;
  if (!ok) {
    failed++;
    console.log(`FAIL ${name} ${detail}`);
  }
};
const day = (ms) => new Date(ms).toISOString().slice(0, 10);

// the days of a year, at noon, on which a schedule is on
const active = (tb, year, offset) => {
  const out = [];
  const start = new Date(0);
  start.setUTCFullYear(year, 0, 1);
  for (let ms = start.getTime() + 12 * 3600000; new Date(ms).getUTCFullYear() === year; ms += 86400000) {
    if (tb.isActive(new Date(ms - offset))) out.push(day(ms));
  }
  return out;
};

// the nth last such weekday of each month, by plain date arithmetic
const expected = (year, weekday, nth) => {
  const out = [];
  for (let m = 0; m < 12; m++) {
    const last = new Date(0);
    last.setUTCFullYear(year, m + 1, 0);
    while (last.getUTCDay() !== weekday) last.setUTCDate(last.getUTCDate() - 1);
    last.setUTCDate(last.getUTCDate() - 7 * (nth - 1));
    out.push(day(last.getTime()));
  }
  return out;
};

const names = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];
for (let weekday = 0; weekday < 7; weekday++) {
  for (const [nth, range] of [[1, "1-7"], [2, "8-14"]]) {
    const tb = new TimeBlocks(`DW(${names[weekday]}) AND RDM(${range})`, { timeZone: "UTC" });
    let bad = "";
    for (let year = 1900; year <= 2200 && !bad; year++) {
      const want = expected(year, weekday, nth).join();
      const got = active(tb, year, 0).join();
      if (want !== got) bad = `${year}: want ${want} got ${got}`;
    }
    check(`${nth === 1 ? "last" : "second last"} ${names[weekday]} of every month, 1900 to 2200`, !bad, bad);
  }
}

// the last day, in zones with other offsets and daylight saving
for (const zone of ["America/New_York", "Australia/Lord_Howe", "Pacific/Kiritimati"]) {
  const tb = new TimeBlocks("RDM(1)", { timeZone: zone });
  let bad = "";
  for (const year of [1999, 2000, 2023, 2024, 2100]) {
    const days = [];
    for (let m = 0; m < 12; m++) {
      const last = new Date(0);
      last.setUTCFullYear(year, m + 1, 0);
      days.push(day(last.getTime()));
    }
    // each wall day is checked by its noon in that zone
    const got = [];
    for (let ms = Date.UTC(year, 0, 1); new Date(ms).getUTCFullYear() === year; ms += 86400000) {
      const noon = tb.toInstant(new Date(ms).getUTCFullYear(), new Date(ms).getUTCMonth() + 1, new Date(ms).getUTCDate(), 12, 0, 0);
      if (tb.isActive(noon)) got.push(day(ms));
    }
    if (days.join() !== got.join()) bad = `${year}: want ${days.join()} got ${got.join()}`;
    if (bad) break;
  }
  check(`RDM(1) is the last day in ${zone}`, !bad, bad);
}

// RDM(31) is the first day of a 31 day month and nothing in a shorter one
{
  const tb = new TimeBlocks("RDM(31)", { timeZone: "UTC" });
  const got = active(tb, 2023, 0).join();
  check("RDM(31) in 2023", got === "2023-01-01,2023-03-01,2023-05-01,2023-07-01,2023-08-01,2023-10-01,2023-12-01", got);
}

// RDM and DM together, and the two forms of one day
{
  const both = new TimeBlocks("RDM(1) AND DM(28-31)", { timeZone: "UTC" });
  const last = new TimeBlocks("RDM(1)", { timeZone: "UTC" });
  check("RDM(1) AND DM(28-31) is RDM(1)", active(both, 2024, 0).join() === active(last, 2024, 0).join());
  const all = new TimeBlocks("RDM(1-31)", { timeZone: "UTC" });
  check("RDM(1-31) is every day", active(all, 2024, 0).length === 366);
}

console.log(`rdm: ${count - failed} of ${count} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
