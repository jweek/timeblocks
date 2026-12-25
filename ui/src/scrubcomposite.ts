import { ScrubChunk } from "./scrubchunk";
import { ScrubLayerMode } from "./scrublayermode";

/** Combines the layers of a row into the cells a chunk holds. */
export class ScrubComposite {
  /**
   * @param modes the mode of each layer, the top layer first
   * @param bits the bits of each layer, in the same order
   * @param offset the first bit to use
   * @param count the number of cells
   */
  static compose(modes: ScrubLayerMode[], bits: { get(index: number): unknown }[], offset: number, count: number): Uint8Array {
    const cells = new Uint8Array(count);
    if (modes.length > 0 && modes.every((mode) => mode === "blend")) {
      // a cell holds a bit for each layer that is on, and 0 for none
      for (let i = 0; i < count; i++) {
        let mask = 0;
        for (let layer = 0; layer < modes.length; layer++) if (bits[layer].get(offset + i)) mask |= 1 << layer;
        cells[i] = mask;
      }
      return cells;
    }
    for (let i = 0; i < count; i++) {
      let state = ScrubChunk.OFF;
      for (let layer = modes.length - 1; layer >= 0; layer--) {
        const on = !!bits[layer].get(offset + i);
        const mode = modes[layer];
        if (mode === "over") {
          if (on) state = layer;
        } else if (mode === "mask") {
          if (!on) state = ScrubChunk.OFF;
        } else if (mode === "dim") {
          if (!on && state !== ScrubChunk.OFF) state |= ScrubChunk.DIM;
        } else if (on) {
          state = ScrubChunk.OFF;
        }
      }
      cells[i] = state;
    }
    return cells;
  }
}
