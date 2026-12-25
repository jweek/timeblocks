import { TBError, type TimeBlocks } from "timeblocks";
import { ScrubBlend } from "./scrubblend";
import { ScrubLayerMode } from "./scrublayermode";

/** One layer of a scrubber row: a schedule, the color it is drawn in, and how it works on the layers below. */
export class TBScrubLayer {
  readonly schedule: TimeBlocks;
  /** any CSS color. Without one the layer is drawn in --tb-active */
  readonly color?: string;
  readonly mode: ScrubLayerMode;

  constructor(schedule: TimeBlocks, color?: string, mode: ScrubLayerMode = "over") {
    if (mode === "blend" && !ScrubBlend.parse(color ?? "")) throw new TBError("a blend layer needs a hex color");
    this.schedule = schedule;
    this.color = color;
    this.mode = mode;
  }
}
