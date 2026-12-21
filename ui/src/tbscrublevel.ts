import { TBInterval } from "timeblocks";

/** One zoom level of a scrubber: a tick, optionally columns, and the size of a cell. */
export class TBScrubLevel {
  readonly tickInterval: number;
  readonly columnInterval?: number;
  readonly cellWidth?: number;
  readonly cellHeight?: number;

  constructor(tickInterval: number, columnInterval?: number, cellWidth?: number, cellHeight?: number) {
    this.tickInterval = tickInterval;
    this.columnInterval = columnInterval;
    this.cellWidth = cellWidth;
    this.cellHeight = cellHeight;
  }

  /** months in columns of a year; days in a month; days in a week; hours in a day; thirty minutes in a day. Coarsest first */
  static standard(): TBScrubLevel[] {
    return [
      new TBScrubLevel(TBInterval.MONTH, TBInterval.YEAR),
      new TBScrubLevel(TBInterval.DAY, TBInterval.MONTH),
      new TBScrubLevel(TBInterval.DAY, TBInterval.WEEK),
      new TBScrubLevel(TBInterval.HOUR, TBInterval.DAY),
      new TBScrubLevel(TBInterval.N30, TBInterval.DAY),
    ];
  }
}
