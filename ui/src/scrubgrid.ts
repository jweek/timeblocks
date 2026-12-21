import { TBError, TBInterval, TBZone } from "timeblocks";
import { ScrubCells } from "./scrubcells";
import { ScrubColumnKind } from "./scrubcolumnkind";
import { ScrubLayout } from "./scrublayout";

/**
 * The layout of a range as columns of an hour, day, week, month or year, each with the ticks in it
 * stacked. Column starts are worked out from the calendar, so no list of columns is built.
 */
export class ScrubGrid implements ScrubLayout {
  private static readonly KINDS: [number, ScrubColumnKind][] = [
    [TBInterval.HOUR, "hour"], [TBInterval.DAY, "day"], [TBInterval.WEEK, "week"],
    [TBInterval.MONTH, "month"], [TBInterval.YEAR, "year"],
  ];
  /** seconds in the longest column of each kind */
  private static readonly WIDEST: Record<ScrubColumnKind, number> = {
    hour: 3600, day: 86400, week: 604800, month: 31 * 86400, year: 366 * 86400,
  };

  /** the most ticks one column may hold. A column with more is too fine to read */
  static readonly MAX_ROWS = 60;

  readonly kind: ScrubColumnKind;
  /** the cells, counted from the start of the first column */
  readonly cells: ScrubCells;
  readonly columnCount: number;
  /** the cells of the tallest column */
  readonly cellsPerColumn: number;
  /** the cells of every column, blank places not counted */
  readonly total: number;
  private readonly zone: TBZone;
  private readonly baseWall: number;

  /**
   * @param startMs any instant in the first column
   * @param endMs the end of the range: columns are added until one starts at or after it
   * @throws TBError when the tick and column interval do not make a grid
   */
  constructor(zone: TBZone, startMs: number, tickInterval: number, columnInterval: number, endMs: number) {
    this.kind = ScrubGrid.check(tickInterval, columnInterval);
    this.zone = zone;
    this.baseWall = ScrubGrid.align(this.kind, zone.wallSeconds(startMs));
    this.cells = new ScrubCells(zone, zone.instantMs(this.baseWall, true), tickInterval);
    const endWall = zone.wallSeconds(endMs);
    let hi = 1;
    while (this.columnStartWall(hi) < endWall) hi *= 2;
    let lo = hi >> 1;
    // the first column that starts at or after the end
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (this.columnStartWall(mid) >= endWall) hi = mid;
      else lo = mid + 1;
    }
    this.columnCount = Math.max(1, lo);
    const months = ScrubGrid.monthsOf(tickInterval);
    this.cellsPerColumn = months
      ? ScrubGrid.columnMonths(this.kind) / months
      : Math.ceil(ScrubGrid.WIDEST[this.kind] / tickInterval);
    this.total = this.columnStartIndex(this.columnCount);
  }

  /** the kind of a column interval, and a check that the tick fits it */
  static check(tickInterval: number, columnInterval: number): ScrubColumnKind {
    const found = ScrubGrid.KINDS.find(([seconds]) => seconds === columnInterval);
    if (!found) throw new TBError("columnInterval must be TBInterval.HOUR, DAY, WEEK, MONTH or YEAR");
    const kind = found[1];
    if (!Number.isInteger(tickInterval) || tickInterval < 1) throw new TBError("tickInterval must be a whole number of seconds, 1 or more");
    if (tickInterval > columnInterval) throw new TBError("columnInterval must be at least tickInterval");
    const months = ScrubGrid.monthsOf(tickInterval);
    if (months) {
      if (kind !== "month" && kind !== "year") throw new TBError("A tick of months needs columns of a month or a year");
      if (ScrubGrid.columnMonths(kind) % months !== 0) throw new TBError(`A tick of ${months} months does not divide a column of a ${kind}`);
    }
    const rows = months ? ScrubGrid.columnMonths(kind) / months : Math.ceil(ScrubGrid.WIDEST[kind] / tickInterval);
    if (rows > ScrubGrid.MAX_ROWS) {
      throw new TBError(`A column of a ${kind} with ticks of ${tickInterval} seconds has ${rows} rows. A column holds at most ${ScrubGrid.MAX_ROWS}`);
    }
    return kind;
  }

  /** whether a tick and a column interval can be drawn together */
  static allows(tickInterval: number, columnInterval: number): boolean {
    try {
      ScrubGrid.check(tickInterval, columnInterval);
      return true;
    } catch {
      return false;
    }
  }

  private static monthsOf(tickInterval: number): number {
    if (tickInterval % TBInterval.YEAR === 0) return (tickInterval / TBInterval.YEAR) * 12;
    if (tickInterval % TBInterval.MONTH === 0) return tickInterval / TBInterval.MONTH;
    return 0;
  }

  private static columnMonths(kind: ScrubColumnKind): number {
    return kind === "year" ? 12 : 1;
  }

  /** the start of the column that holds a wall clock */
  private static align(kind: ScrubColumnKind, wall: number): number {
    const date = new Date(wall * 1000);
    switch (kind) {
      case "hour": return Math.floor(wall / 3600) * 3600;
      case "day": return Math.floor(wall / 86400) * 86400;
      case "week": {
        const days = Math.floor(wall / 86400);
        return (days - (((days + 3) % 7) + 7) % 7) * 86400;
      }
      case "month": return Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), 1) / 1000;
      default: return Date.UTC(date.getUTCFullYear(), 0, 1) / 1000;
    }
  }

  /** the wall clock seconds column c starts at */
  columnStartWall(c: number): number {
    switch (this.kind) {
      case "hour": return this.baseWall + c * 3600;
      case "day": return this.baseWall + c * 86400;
      case "week": return this.baseWall + c * 604800;
      default: {
        const date = new Date(this.baseWall * 1000);
        if (this.kind === "month") date.setUTCMonth(date.getUTCMonth() + c);
        else date.setUTCFullYear(date.getUTCFullYear() + c);
        return date.getTime() / 1000;
      }
    }
  }

  columnStartInstant(c: number): Date {
    return new Date(this.zone.instantMs(this.columnStartWall(c), true));
  }

  columnStartIndex(c: number): number {
    return this.cells.indexOfWall(this.columnStartWall(c) - 1) + 1;
  }

  columnCellCount(c: number): number {
    return this.columnStartIndex(c + 1) - this.columnStartIndex(c);
  }

  /** the cell at a place in a column, or -1 for a blank place */
  indexAt(c: number, place: number): number {
    return place < this.columnCellCount(c) ? this.columnStartIndex(c) + place : -1;
  }

  locate(index: number): { column: number; cell: number } {
    let lo = 0;
    let hi = this.columnCount - 1;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (this.columnStartIndex(mid) <= index) lo = mid;
      else hi = mid - 1;
    }
    return { column: lo, cell: index - this.columnStartIndex(lo) };
  }
}
