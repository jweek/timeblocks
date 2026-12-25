import type { TBDateLabels } from "timeblocks";
import { TBScrubLevel } from "./tbscrublevel";
import { TBScrubRow } from "./tbscrubrow";
import { TBScrubberView } from "./tbscrubberview";

/** options of a TBScrubber */
export interface TBScrubberOptions {
  /** the rows, one below the other. Each is a band of cells */
  rows: TBScrubRow[];
  /** the start of the range. Defaults to now */
  startDate?: Date;
  /** how long the range is: seconds, or terms such as "1W + 1D". Defaults to "1Y" */
  duration?: string | number;
  /** the seconds in one cell. Defaults to a day */
  tickInterval?: number;
  /** what one column covers: TBInterval.HOUR, DAY, WEEK, MONTH or YEAR. The ticks in it are stacked. Without it every cell is a column */
  columnInterval?: number;
  /** the zoom levels, coarsest first. They replace tickInterval, columnInterval, cellWidth and cellHeight */
  levels?: TBScrubLevel[];
  /** the index of the level shown first. Defaults to the last */
  level?: number;
  /** the width of a cell in pixels, 5 to 25. Defaults by the size of the column, or of the tick without columns */
  cellWidth?: number;
  /** the height of a cell in pixels when `height` is "auto". Defaults to 24, or to 6 when cells are stacked */
  cellHeight?: number;
  /** the height of the canvas in pixels, which sets the height of the cells, or "auto". Defaults to 120, or to 300 when cells are stacked */
  height?: number | "auto";
  /** the most cells kept for each row. Defaults to 5000 */
  cacheCells?: number;
  /** an IANA zone name. Defaults to the zone of the first layer's schedule */
  timeZone?: string;
  /** a BCP 47 language tag for the labels. Defaults to the locale of the machine */
  locale?: string;
  /** the text of the labels. Defaults to one made from timeZone and locale */
  labels?: TBDateLabels;
  /** show the footer with the dates of the columns. Defaults to true */
  showFooter?: boolean;
  /** pixels of dragging for one pixel of cell width, or for a level times the cell width. Defaults to 5 */
  zoomSensitivity?: number;
  /** stops the user from zooming, by dragging up or down or with the wheel. Scrolling still works. Defaults to false */
  lockZoom?: boolean;
  /** called after the user scrolls or zooms */
  onChange?: (view: TBScrubberView) => void;
}
