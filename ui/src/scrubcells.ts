import { TBError, TBInterval, TBZone } from "timeblocks";

/**
 * The cells of a range: cell i starts i ticks after the start, counted on the wall clock of the
 * zone as the library counts ticks. A tick of whole months or years steps the calendar. Nothing is
 * listed ahead of time, so a range may be any length.
 */
export class ScrubCells {
  readonly zone: TBZone;
  readonly startMs: number;
  readonly tickInterval: number;
  private readonly startWall: number;
  private readonly months: number;
  /** the wall seconds of every cell reached so far, for ticks of months */
  private readonly walls: number[];

  constructor(zone: TBZone, startMs: number, tickInterval: number) {
    if (!Number.isInteger(tickInterval) || tickInterval < 1) {
      throw new TBError("tickInterval must be a whole number of seconds, 1 or more");
    }
    this.zone = zone;
    this.startMs = startMs;
    this.tickInterval = tickInterval;
    this.startWall = zone.wallSeconds(startMs);
    this.months =
      tickInterval % TBInterval.YEAR === 0 ? (tickInterval / TBInterval.YEAR) * 12 :
      tickInterval % TBInterval.MONTH === 0 ? tickInterval / TBInterval.MONTH : 0;
    this.walls = [this.startWall];
  }

  /** the wall clock seconds cell i starts at */
  wallAt(i: number): number {
    if (!this.months) return this.startWall + i * this.tickInterval;
    while (this.walls.length <= i) {
      const date = new Date(this.walls[this.walls.length - 1] * 1000);
      date.setUTCMonth(date.getUTCMonth() + this.months);
      this.walls.push(date.getTime() / 1000);
    }
    return this.walls[i];
  }

  /** the instant cell i starts. A cell over a skipped time starts where the clocks jump */
  instantAt(i: number): Date {
    return new Date(this.zone.instantMs(this.wallAt(i), true));
  }

  /** the last cell that starts at or before a wall clock: -1 before the first */
  indexOfWall(wall: number): number {
    if (wall < this.startWall) return -1;
    if (!this.months) return Math.floor((wall - this.startWall) / this.tickInterval);
    let hi = 1;
    while (this.wallAt(hi) <= wall) hi *= 2;
    let lo = hi >> 1;
    while (lo < hi - 1) {
      const mid = (lo + hi) >> 1;
      if (this.wallAt(mid) <= wall) lo = mid;
      else hi = mid;
    }
    return lo;
  }

  /** the cell that holds an instant */
  indexOf(instant: Date): number {
    return this.indexOfWall(this.zone.wallSeconds(instant.getTime()));
  }

  /** the number of cells that start before an instant, counting from cell 0 */
  countBefore(endMs: number): number {
    return this.indexOfWall(this.zone.wallSeconds(endMs) - 1) + 1;
  }

  /**
   * the cell to start a query at so that it reaches cell i with the cells after it as the library
   * lays them out. A cell over a skipped time starts at the time after the skip, where a query
   * would start its cells again, so the query starts earlier.
   */
  queryStart(i: number): number {
    let start = i;
    while (start > 0 && !this.roundTrips(start)) start--;
    return start;
  }

  private roundTrips(i: number): boolean {
    const wall = this.wallAt(i);
    return this.zone.wallSeconds(this.zone.instantMs(wall, true)) === wall;
  }
}
