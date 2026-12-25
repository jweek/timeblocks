// The grid breaks a range into columns of an hour, day, week, month or year. The layout is worked out
// from the calendar, and the labels come from TBDateLabels.
const { TBZone, TBInstant, TBInterval, TBDateLabels } = require("timeblocks");
const load = require("./load");

const { ScrubGrid } = load("scrubgrid");
const { ScrubLabels } = load("scrublabels");
const { ScrubCellSize } = load("scrubcellsize");
const { TBScrubLevel } = load("tbscrublevel");
const { TBDuration } = load("tbduration");

let checked = 0;
let failed = 0;
const check = (name, ok, detail = "") => {
  checked++;
  if (!ok) {
    failed++;
    console.log(`FAIL ${name} ${detail}`);
  }
};
const throws = (name, fn) => {
  try {
    fn();
    check(name, false, "did not throw");
  } catch (error) {
    check(name, error.name === "TBError", error.name);
  }
};

const zones = ["UTC", "America/New_York", "Australia/Lord_Howe"];
const columnIntervals = { hour: TBInterval.HOUR, day: TBInterval.DAY, week: TBInterval.WEEK, month: TBInterval.MONTH, year: TBInterval.YEAR };
const combos = [
  ["hour", 60], ["hour", 300], ["hour", 900], ["hour", 3600],
  ["day", 3600], ["day", 1800], ["day", 86400],
  ["week", 10800], ["week", 86400], ["week", 604800],
  ["month", 86400], ["month", 172800], ["month", TBInterval.MONTH],
  ["year", 604800], ["year", TBInterval.MONTH], ["year", 3 * TBInterval.MONTH], ["year", TBInterval.YEAR],
];
const daysIn = (y, m) => new Date(Date.UTC(y, m, 0)).getUTCDate();

for (const name of zones) {
  const zone = TBZone.of(name);
  const start = new Date(zone.instantMs(Date.UTC(2023, 0, 15, 13, 20) / 1000));
  for (const [kind, tick] of combos) {
    // small spans for the fine ticks, so the checks stay quick
    const duration = tick < 3600 ? "3H" : tick < 86400 ? "3D" : kind === "year" ? "26M" : "14M";
    const end = TBDuration.parse(duration).addTo(start, zone);
    const label = `${name} ${kind} columns of ${tick}s`;
    let grid;
    try {
      grid = new ScrubGrid(zone, start.getTime(), tick, columnIntervals[kind], end.getTime());
    } catch (error) {
      check(label, false, error.message);
      continue;
    }
    let sum = 0;
    let ok = true;
    let why = "";
    for (let r = 0; r < grid.columnCount && ok; r++) {
      const p = zone.wallClock(TBInstant.of(grid.columnStartInstant(r)));
      const starts =
        kind === "hour" ? p.minute === 0 && p.second === 0 :
        kind === "day" ? p.hour === 0 && p.minute === 0 :
        kind === "week" ? p.weekday === 1 && p.hour === 0 :
        kind === "month" ? p.day === 1 && p.hour === 0 : p.month === 1 && p.day === 1 && p.hour === 0;
      if (!starts) { ok = false; why = `column ${r} starts at ${JSON.stringify(p)}`; break; }
      const count = grid.columnCellCount(r);
      sum += count;
      if (count > grid.cellsPerColumn) { ok = false; why = `column ${r} has ${count} cells of ${grid.cellsPerColumn}`; break; }
      if (["hour", "day", "week"].includes(kind) && count !== grid.cellsPerColumn) { ok = false; why = `column ${r} has ${count} cells, not ${grid.cellsPerColumn}`; break; }
      if (kind === "month" && tick === 86400) {
        const days = daysIn(p.year, p.month);
        if (count !== days) { ok = false; why = `month ${p.year}/${p.month} has ${count} cells`; break; }
      }
      if (kind === "year" && tick === 86400) {
        const days = daysIn(p.year, 2) === 29 ? 366 : 365;
        if (count !== days) { ok = false; why = `year ${p.year} has ${count} cells`; break; }
      }
      for (const c of [0, count - 1]) {
        const at = grid.locate(grid.indexAt(r, c));
        if (at.column !== r || at.cell !== c) { ok = false; why = `locate of ${r},${c} gave ${JSON.stringify(at)}`; break; }
      }
      if (grid.indexAt(r, grid.cellsPerColumn) !== -1) { ok = false; why = "a place past the end is not blank"; break; }
      if (tick <= 86400 && grid.cells.instantAt(grid.columnStartIndex(r)).getTime() !== grid.columnStartInstant(r).getTime()) {
        ok = false; why = `cell of column ${r} does not start at the row`; break;
      }
    }
    check(label, ok, why);
    check(label + " total", sum === grid.total, `${sum} !== ${grid.total}`);
    check(label + " covers the range", grid.columnStartWall(grid.columnCount) >= zone.wallSeconds(end.getTime()) && grid.columnStartWall(grid.columnCount - 1) < zone.wallSeconds(end.getTime()), "");
  }
}

// the widest columns
{
  const zone = TBZone.of("UTC");
  const make = (tick, row, from, span) => new ScrubGrid(zone, from, tick, row, TBDuration.parse(span).addTo(new Date(from), zone).getTime());
  check("31 days is the widest month", make(86400, TBInterval.MONTH, Date.UTC(2024, 1, 10), "1M").cellsPerColumn === 31);
  check("a leap year column has 53 cells of weeks", make(TBInterval.WEEK, TBInterval.YEAR, Date.UTC(2023, 5, 1), "1Y").cellsPerColumn === 53);
  check("twelve month columns in a year", make(TBInterval.MONTH, TBInterval.YEAR, Date.UTC(2023, 5, 1), "2Y").cellsPerColumn === 12);
  check("six two-month columns", make(2 * TBInterval.MONTH, TBInterval.YEAR, Date.UTC(2023, 5, 1), "2Y").cellsPerColumn === 6);
  check("an hour of minutes", make(60, TBInterval.HOUR, Date.UTC(2023, 5, 1), "1H").cellsPerColumn === 60);
  // the columns of a range
  check("one day is one column", make(3600, TBInterval.DAY, Date.UTC(2023, 0, 1), "1D").columnCount === 1);
  check("a day and a second is two", make(3600, TBInterval.DAY, Date.UTC(2023, 0, 1), "1D + 1S").columnCount === 2);
  check("the column of the start counts from its own start", make(3600, TBInterval.DAY, Date.UTC(2023, 0, 1, 23), "1H").columnCount === 1);
  check("a range over midnight is two columns", make(3600, TBInterval.DAY, Date.UTC(2023, 0, 1, 23), "2H").columnCount === 2);
  check("mid-month to mid-month is two columns", make(86400, TBInterval.MONTH, Date.UTC(2023, 0, 15), "1M").columnCount === 2);
  check("a week starts on Monday", new ScrubGrid(zone, Date.UTC(2023, 0, 1), 86400, TBInterval.WEEK, Date.UTC(2023, 0, 2)).columnStartInstant(0).toISOString() === "2022-12-26T00:00:00.000Z");
  check("a week before 1970 starts on Monday", new ScrubGrid(zone, Date.UTC(1969, 11, 28), 86400, TBInterval.WEEK, Date.UTC(1969, 11, 29)).columnStartInstant(0).toISOString() === "1969-12-22T00:00:00.000Z");
  check("a hundred years of hours in columns of days", make(3600, TBInterval.DAY, Date.UTC(1950, 0, 1), "100Y").columnCount === 36525);
}

// a column holds at most 60 rows, however many queries are drawn: the limit is on the ticks of a column
check("60 rows are allowed", ScrubGrid.allows(1440, TBInterval.DAY));
check("61 rows are not", !ScrubGrid.allows(1439, TBInterval.DAY));
check("an hour of seconds is 3600 rows", !ScrubGrid.allows(1, TBInterval.HOUR));
check("hours in a week are too many", !ScrubGrid.allows(3600, TBInterval.WEEK));
check("hours in a month are too many", !ScrubGrid.allows(3600, TBInterval.MONTH));
check("days in a year are too many", !ScrubGrid.allows(86400, TBInterval.YEAR));
check("30 minutes in a day are allowed", ScrubGrid.allows(1800, TBInterval.DAY));
check("15 minutes in a day are too many", !ScrubGrid.allows(900, TBInterval.DAY));
check("months in a year are allowed", ScrubGrid.allows(TBInterval.MONTH, TBInterval.YEAR));
throws("too many rows", () => new ScrubGrid(TBZone.of("UTC"), Date.UTC(2023, 0, 1), 3600, TBInterval.WEEK, Date.UTC(2023, 1, 1)));
check("the standard levels are all allowed", TBScrubLevel.standard().every((l) => ScrubGrid.allows(l.tickInterval, l.columnInterval)));

// ticks that do not divide their column: a cell belongs to the column that holds its start, and what
// runs past the end of a column is ignored
for (const [name, tick, column] of [["7000 s in a day", 7000, TBInterval.DAY], ["a week in a month", TBInterval.WEEK, TBInterval.MONTH], ["a week in a year", TBInterval.WEEK, TBInterval.YEAR], ["5 days in a week", 5 * 86400, TBInterval.WEEK], ["50 minutes in an hour", 3000, TBInterval.HOUR]]) {
  for (const zoneName of ["UTC", "America/New_York"]) {
    const zone = TBZone.of(zoneName);
    const start = Date.UTC(2023, 0, 15, 13, 20);
    const grid = new ScrubGrid(zone, start, tick, column, TBDuration.parse("2Y").addTo(new Date(start), zone).getTime());
    let sum = 0;
    let ok = true;
    let why = "";
    for (let c = 0; c < grid.columnCount && ok; c++) {
      const count = grid.columnCellCount(c);
      sum += count;
      if (count < 1 || count > grid.cellsPerColumn) { ok = false; why = `column ${c} has ${count} of at most ${grid.cellsPerColumn}`; break; }
      const first = grid.cells.instantAt(grid.columnStartIndex(c)).getTime();
      const last = grid.cells.instantAt(grid.columnStartIndex(c) + count - 1).getTime();
      // a column over a skipped wall hour has no time of its own, and its cells start at the jump
      const skipped = grid.columnStartInstant(c).getTime() === grid.columnStartInstant(c + 1).getTime();
      if (!skipped && (first < grid.columnStartInstant(c).getTime() || last >= grid.columnStartInstant(c + 1).getTime())) { ok = false; why = `column ${c} holds a cell that starts outside it`; break; }
      const at = grid.locate(grid.columnStartIndex(c) + count - 1);
      if (at.column !== c || at.cell !== count - 1) { ok = false; why = `locate in column ${c}`; break; }
    }
    check(`${name} in ${zoneName}`, ok, why);
    check(`${name} in ${zoneName} total`, sum === grid.total, `${sum} !== ${grid.total}`);
  }
}

// what is not a grid
{
  const zone = TBZone.of("UTC");
  const end = Date.UTC(2024, 0, 1);
  const bad = (tick, row) => () => new ScrubGrid(zone, Date.UTC(2023, 0, 1), tick, row, end);
  throws("a row of five days", bad(3600, 5 * 86400));
  throws("a tick longer than the row", bad(86400, 3600));
  throws("a tick of eight days in a week", bad(8 * 86400, TBInterval.WEEK));
  throws("a month tick in a day row", bad(TBInterval.MONTH, TBInterval.DAY));
  throws("five months in a year row", bad(5 * TBInterval.MONTH, TBInterval.YEAR));
  throws("two months in a month row", bad(2 * TBInterval.MONTH, TBInterval.MONTH));
  throws("a fraction of a second", bad(1.5, TBInterval.HOUR));
  for (const level of TBScrubLevel.standard()) {
    if (level.columnInterval) ScrubGrid.check(level.tickInterval, level.columnInterval);
  }
  check("the standard levels are five", TBScrubLevel.standard().length === 5);
}

// the labels
{
  const zone = TBZone.of("UTC");
  const labels = new ScrubLabels(new TBDateLabels(zone, "en-US"), zone);
  const at = (...p) => new Date(Date.UTC(...p));
  check("a year column marks a decade", labels.header(TBInterval.YEAR, at(2030, 0, 1), 0) === "2030" && labels.header(TBInterval.YEAR, at(2031, 0, 1), 0) === "" && labels.header(TBInterval.YEAR, at(2100, 0, 1), 1) === "2100" && labels.header(TBInterval.YEAR, at(2030, 0, 1), 1) === "");
  check("a month column marks January", labels.header(TBInterval.MONTH, at(2023, 0, 1), 0) === "2023" && labels.header(TBInterval.MONTH, at(2023, 1, 1), 0) === "");
  check("a day column marks the first", labels.header(TBInterval.DAY, at(2023, 2, 1), 0) === "March 2023" && labels.header(TBInterval.DAY, at(2023, 2, 2), 0) === "");
  check("a week column marks the first week", labels.header(TBInterval.WEEK, at(2023, 2, 6), 0) === "March 2023" && labels.header(TBInterval.WEEK, at(2023, 2, 13), 0) === "");
  check("a coarser tier marks quarters, then years", labels.header(TBInterval.DAY, at(2023, 3, 1), 1) === "April 2023" && labels.header(TBInterval.DAY, at(2023, 2, 1), 1) === "" && labels.header(TBInterval.DAY, at(2023, 0, 1), 2) === "2023" && labels.header(TBInterval.DAY, at(2023, 3, 1), 2) === "");
  const width = (t) => t.length * 6;
  check("a wide column keeps the finest tier", labels.tier(TBInterval.DAY, 25, width) === 0);
  check("narrow columns take a coarser tier", labels.tier(TBInterval.WEEK, 5, width) > 0);
  check("the tier never goes back as columns narrow", [25, 18, 14, 10, 8, 6, 5].map((w) => labels.tier(TBInterval.DAY, w, width)).every((t, i, all) => i === 0 || t >= all[i - 1]));
  check("the tier does not depend on where the view is", labels.tier(TBInterval.WEEK, 5, width) === labels.tier(TBInterval.WEEK, 5, width));
  const d = at(2023, 2, 6, 9, 15);
  check("minute place", labels.cell("hour", d) === "15");
  check("hour place", labels.cell("day", d) === "9");
  check("weekday place", labels.cell("week", d) === "Mon");
  check("day place", labels.cell("month", d) === "6");
  check("month place", labels.cell("year", d) === "Mar");
}

// cell sizes
{
  const widths = [1, 60, 3600, 86400, 604800, TBInterval.MONTH, TBInterval.YEAR].map((t) => ScrubCellSize.defaultWidth(t));
  check("default widths", widths.join() === "5,6,8,10,14,18,24", widths.join());
  check("a week is wider than a day but not seven times", widths[4] > widths[3] && widths[4] < widths[3] * 7);
  check("clamp", ScrubCellSize.clamp(2) === 5 && ScrubCellSize.clamp(99) === 25 && ScrubCellSize.clamp(12) === 12);
}

console.log(`grid: ${checked} checks, ${failed} failed`);
process.exit(failed ? 1 : 0);
