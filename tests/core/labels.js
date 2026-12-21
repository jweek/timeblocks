const { TimeBlocks, TBDateLabels, TBError } = require("timeblocks");
let pass = 0, fail = 0;
const eq = (name, got, want) => { if (got === want) pass++; else { fail++; console.log("FAIL", name, JSON.stringify(got), "!==", JSON.stringify(want)); } };
const has = (name, got, ...parts) => { for (const p of parts) { if (got.includes(p)) pass++; else { fail++; console.log("FAIL", name, JSON.stringify(got), "lacks", p); } } };

// the layer must give what Intl gives for the same zone and locale, so compare with Intl itself
const intl = (zone, locale, o, d) => new Intl.DateTimeFormat(locale, { ...o, timeZone: zone }).format(d);
const d = new Date("2023-01-02T14:00:00Z");
const ny = new TBDateLabels("America/New_York", "en-US");
eq("date", ny.date(d), intl("America/New_York", "en-US", { year: "numeric", month: "short", day: "numeric" }, d));
eq("time", ny.time(d), intl("America/New_York", "en-US", { hour: "numeric", minute: "2-digit" }, d));
has("date parts", ny.date(d), "Jan", "2", "2023");
has("time parts", ny.time(d), "9:00");
has("dayOfWeek", ny.dayOfWeek(d), "Mon", "Jan", "2");
has("dateTime", ny.dateTime(d), "Jan", "2023", "9:00");
has("monthYear", ny.monthYear(d), "January", "2023");
eq("year", ny.year(d), "2023");
// the locale is honored
has("de", new TBDateLabels("Europe/Berlin", "de-DE").monthYear(d), "Januar", "2023");
has("fr weekday", new TBDateLabels("UTC", "fr-FR").weekdayName(1), "lundi");
// the zone is honored
has("zone moves the day", new TBDateLabels("Asia/Tokyo", "en-US").date(new Date("2023-01-01T20:00:00Z")), "Jan", "2", "2023");
// names
eq("monthName", ny.monthName(3), "March");
eq("monthName short", ny.monthName(3, true), "Mar");
eq("weekdayName Mon", ny.weekdayName(1), "Monday");
eq("weekdayName Sun", ny.weekdayName(7), "Sunday");
eq("all months differ", new Set(Array.from({ length: 12 }, (_, i) => ny.monthName(i + 1))).size, 12);
eq("all weekdays differ", new Set(Array.from({ length: 7 }, (_, i) => ny.weekdayName(i + 1))).size, 7);
// spans
has("span, one day", ny.span(d, new Date("2023-01-02T22:00:00Z")), "9:00", "5:00");
has("span, two days", ny.span(d, new Date("2023-01-03T14:00:00Z")), "Jan 2", "Jan 3");
// the day clocks spring forward: 7:30 UTC is 3:30 in New York
has("dst", ny.time(new Date("2023-03-12T07:30:00Z")), "3:30");
has("far date", new TBDateLabels("UTC", "en-US").date(new Date("9999-12-31T00:00:00Z")), "Dec", "31", "9999");
has("TimeBlocks.labels uses its zone", new TimeBlocks("ALL", { timeZone: "Asia/Tokyo" }).labels().time(new Date("2023-01-01T00:00:00Z")), "9:00");
class Loud extends TBDateLabels { date(x) { return super.date(x).toUpperCase(); } }
eq("subclass", new Loud("UTC", "en-US").date(new Date("2023-01-02T00:00:00Z")), "JAN 2, 2023");
let threw = ""; try { ny.date(new Date(NaN)); } catch (e) { threw = e instanceof TBError ? e.message : "other"; }
eq("invalid date", threw, "Invalid date");
let zoneErr = ""; try { new TBDateLabels("Nope/Zone"); } catch (e) { zoneErr = e.message; }
eq("unknown zone", zoneErr, "Unknown time zone: Nope/Zone");
console.log(`labels: ${pass} of ${pass + fail} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
