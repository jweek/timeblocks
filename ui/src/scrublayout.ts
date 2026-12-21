import { ScrubCells } from "./scrubcells";
import { ScrubColumnKind } from "./scrubcolumnkind";

/** How the cells of a range are laid out: in columns, each with its cells stacked. */
export interface ScrubLayout {
  readonly cells: ScrubCells;
  /** the number of cells in the range */
  readonly total: number;
  readonly columnCount: number;
  /** the cells in the tallest column */
  readonly cellsPerColumn: number;
  /** what a column covers, or null when each column is one cell */
  readonly kind: ScrubColumnKind | null;
  /** the index of the first cell of column c */
  columnStartIndex(c: number): number;
  /** the cells in column c */
  columnCellCount(c: number): number;
  /** the instant column c starts */
  columnStartInstant(c: number): Date;
  /** the column and the place in it of a cell */
  locate(index: number): { column: number; cell: number };
}
