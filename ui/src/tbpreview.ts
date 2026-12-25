/** What the query editor shows of the schedule: cells from a start. */
export interface TBPreview {
  /** the start of the range */
  startDate: Date;
  /** the seconds in a cell */
  tickInterval: number;
  /** the tick sizes the tick size field offers, in seconds. Defaults to a minute, hour, day, week and month */
  tickIntervals?: number[];
  /** how long the range is: seconds, or terms such as "1W + 1D" */
  duration: string | number;
  /** what one column covers: TBInterval.HOUR, DAY, WEEK, MONTH or YEAR. The ticks in it are stacked. Without it every cell is a column */
  columnInterval?: number;
  /** for the text of a tb file with several queries: "rows" (default) gives each its own row, "composite" blends them in one row, "selected" shows the active query alone */
  view?: "composite" | "rows" | "selected";
  /** show fields for the start date, the tick size, the duration and the column interval above the scrubber */
  controls?: boolean;
}
