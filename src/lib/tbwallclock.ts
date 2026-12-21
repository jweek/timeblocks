/**
 * The date and time a clock shows. It is not a moment: with no zone, the same parts fit different
 * instants in different zones, a time the clocks skipped fits none, and a time they repeated fits
 * two. A TBInstant is the moment.
 */
export interface TBWallClock {
  year: number;
  /** 1 to 12 */
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
  /** 1 (Mon) to 7 (Sun) */
  weekday: number;
}
