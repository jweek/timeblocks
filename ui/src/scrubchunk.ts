/**
 * The cells of one stretch of a row: for each, the index of the layer that draws it, with DIM added
 * when the cell is dimmed, or OFF.
 */
export class ScrubChunk {
  /** cells in a chunk, but the last of a range */
  static readonly SIZE = 512;
  static readonly OFF = 255;
  static readonly DIM = 128;
  /** the most layers a row may have */
  static readonly MAX_LAYERS = 100;

  readonly index: number;
  readonly cells: Uint8Array;

  constructor(index: number, cells: Uint8Array) {
    this.index = index;
    this.cells = cells;
  }
}
