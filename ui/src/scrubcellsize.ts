import { TBInterval } from "timeblocks";

/** The width of a cell: its default for a tick, and the range the user can zoom within. */
export class ScrubCellSize {
  static readonly MIN = 5;
  static readonly MAX = 25;
  static readonly HEIGHT = 24;
  /** the default height of a cell when the cells of a column are stacked */
  static readonly STACKED_HEIGHT = 6;
  /** the tallest a canvas grows by itself */
  static readonly MAX_AUTO = 2000;

  /** by the largest unit that fits in the tick, so a week is wider than a day but not seven times */
  static defaultWidth(tickInterval: number): number {
    if (tickInterval >= TBInterval.YEAR) return 24;
    if (tickInterval >= TBInterval.MONTH) return 18;
    if (tickInterval >= TBInterval.WEEK) return 14;
    if (tickInterval >= TBInterval.DAY) return 10;
    if (tickInterval >= TBInterval.HOUR) return 8;
    if (tickInterval >= TBInterval.MINUTE) return 6;
    return 5;
  }

  static clamp(width: number): number {
    return Math.min(Math.max(width, ScrubCellSize.MIN), ScrubCellSize.MAX);
  }
}
