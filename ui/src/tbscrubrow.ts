import { TBError } from "timeblocks";
import { ScrubChunk } from "./scrubchunk";
import { TBScrubLayer } from "./tbscrublayer";

/** A named row of cells. `layers[0]` is the top layer. */
export class TBScrubRow {
  readonly name: string;
  readonly layers: TBScrubLayer[];

  constructor(name: string, layers: TBScrubLayer[]) {
    if (!layers.length) throw new TBError("A row needs at least one layer");
    if (layers.length > ScrubChunk.MAX_LAYERS) throw new TBError(`A row has at most ${ScrubChunk.MAX_LAYERS} layers`);
    this.name = name;
    this.layers = layers;
  }
}
