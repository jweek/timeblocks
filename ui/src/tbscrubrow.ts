import { TBError } from "timeblocks";
import { ScrubBlend } from "./scrubblend";
import { ScrubChunk } from "./scrubchunk";
import { TBScrubLayer } from "./tbscrublayer";

/** A named row of cells. `layers[0]` is the top layer. */
export class TBScrubRow {
  readonly name: string;
  readonly layers: TBScrubLayer[];

  constructor(name: string, layers: TBScrubLayer[]) {
    if (!layers.length) throw new TBError("A row needs at least one layer");
    if (layers.length > ScrubChunk.MAX_LAYERS) throw new TBError(`A row has at most ${ScrubChunk.MAX_LAYERS} layers`);
    const blends = layers.filter((layer) => layer.mode === "blend").length;
    if (blends > 0 && blends < layers.length) throw new TBError("blend layers cannot be mixed with other modes");
    if (blends > ScrubBlend.MAX_LAYERS) throw new TBError(`a blend row has at most ${ScrubBlend.MAX_LAYERS} layers`);
    this.name = name;
    this.layers = layers;
  }
}
