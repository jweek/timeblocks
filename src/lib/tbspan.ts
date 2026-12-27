/**
 * A stretch of consecutive seconds a schedule is on, cut to the window that was asked about.
 * `endDate` is the first second after it that the schedule is off. A side that is null goes on
 * past the edge of the window.
 */
export interface TBSpan {
  startDate: Date | null;
  endDate: Date | null;
}
