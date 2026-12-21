import { ScrubCells } from "./scrubcells";
import { ScrubChunk } from "./scrubchunk";
import { ScrubComposite } from "./scrubcomposite";
import { TBScrubRow } from "./tbscrubrow";

/**
 * The cells of one row, kept in chunks. A chunk is made from the layers when it is first needed.
 * Past the budget the chunks farthest from the view are forgotten.
 */
export class ScrubCache {
  private readonly chunks = new Map<number, ScrubChunk>();
  private readonly row: TBScrubRow;
  private readonly cells: ScrubCells;
  private readonly total: number;
  private readonly budget: number;

  /**
   * @param total the number of cells in the range
   * @param budget the most cells kept for the row, not counting what the view needs
   */
  constructor(row: TBScrubRow, cells: ScrubCells, total: number, budget: number) {
    this.row = row;
    this.cells = cells;
    this.total = total;
    this.budget = budget;
  }

  /** the number of cells kept */
  get size(): number {
    let size = 0;
    for (const chunk of this.chunks.values()) size += chunk.cells.length;
    return size;
  }

  /** the numbers of the chunks kept */
  get kept(): number[] {
    return [...this.chunks.keys()].sort((a, b) => a - b);
  }

  /** makes the cells from `first` to `last` ready, and forgets what is far from them if over budget */
  show(first: number, last: number): void {
    const lastCell = Math.min(last, this.total - 1);
    if (lastCell < first) return;
    const from = Math.floor(Math.max(first, 0) / ScrubChunk.SIZE);
    const to = Math.floor(lastCell / ScrubChunk.SIZE);
    for (let chunk = from; chunk <= to; chunk++) this.get(chunk);
    const center = (from + to) / 2;
    while (this.size > this.budget) {
      let far = -1;
      let distance = -1;
      for (const index of this.chunks.keys()) {
        if (index >= from && index <= to) continue;
        const d = Math.abs(index - center);
        if (d > distance) {
          distance = d;
          far = index;
        }
      }
      if (far < 0) break;
      this.chunks.delete(far);
    }
  }

  /** the layer that draws cell i, or ScrubChunk.OFF */
  cellAt(i: number): number {
    if (i < 0 || i >= this.total) return ScrubChunk.OFF;
    return this.get(Math.floor(i / ScrubChunk.SIZE)).cells[i % ScrubChunk.SIZE];
  }

  /** a chunk, made when it is not kept */
  get(index: number): ScrubChunk {
    let chunk = this.chunks.get(index);
    if (!chunk) {
      chunk = this.make(index);
      this.chunks.set(index, chunk);
    }
    return chunk;
  }

  private make(index: number): ScrubChunk {
    const first = index * ScrubChunk.SIZE;
    const count = Math.min(ScrubChunk.SIZE, this.total - first);
    const start = this.cells.queryStart(first);
    const margin = first - start;
    const layers = this.row.layers;
    const bits = layers.map((layer) =>
      layer.schedule.getRangeData(this.cells.instantAt(start), this.cells.tickInterval, margin + count).bits
    );
    return new ScrubChunk(index, ScrubComposite.compose(layers.map((layer) => layer.mode), bits, margin, count));
  }
}
