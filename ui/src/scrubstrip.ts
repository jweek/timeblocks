import { ScrubCells } from "./scrubcells";
import { ScrubColumnKind } from "./scrubcolumnkind";
import { ScrubLayout } from "./scrublayout";

/** The layout without a column interval: every cell is a column of its own. */
export class ScrubStrip implements ScrubLayout {
  readonly cells: ScrubCells;
  readonly total: number;
  readonly columnCount: number;
  readonly cellsPerColumn = 1;
  readonly kind: ScrubColumnKind | null = null;

  /** @param endMs the end of the range: every tick that starts before it is a column */
  constructor(cells: ScrubCells, endMs: number) {
    this.cells = cells;
    this.total = cells.countBefore(endMs);
    this.columnCount = this.total;
  }

  columnStartIndex(c: number): number {
    return c;
  }

  columnCellCount(): number {
    return 1;
  }

  columnStartInstant(c: number): Date {
    return this.cells.instantAt(c);
  }

  locate(index: number): { column: number; cell: number } {
    return { column: index, cell: 0 };
  }
}
