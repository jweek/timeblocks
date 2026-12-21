/** what the scrubber reports after the user scrolls or zooms */
export interface TBScrubberView {
  /** the first visible pixel across the content */
  offsetX: number;
  /** the width of a cell in pixels */
  cellWidth: number;
  /** the index of the zoom level, when there are levels */
  level?: number;
}
