import { TimeBlocks } from "timeblocks";
import { TBScrubber, TBScrubLayer, TBScrubLevel, TBScrubRow } from "timeblocks-ui";
import { element, themeSwitch } from "../shared/page";

themeSwitch();
const zone = { timeZone: "UTC" };
const a = new TimeBlocks("DW(mon-fri) AND H(9-17)", zone);
const b = new TimeBlocks("H(12-18)", zone);

// Query A is drawn as it is. Query B is drawn below it with three states:
//   clear      B is off
//   dimmed     B is on while A is off
//   solid      B and A are both on
// Each column is a day from 2023 to 2030 and its 30 minute ticks are stacked. Drag up or down to
// change the detail, drag sideways to scroll, or hold Ctrl and use the wheel.
new TBScrubber(element("scrubber"), {
  rows: [
    new TBScrubRow("Query A", [new TBScrubLayer(a)]),
    new TBScrubRow("Query B", [new TBScrubLayer(a, undefined, "dim"), new TBScrubLayer(b, "#c2185b")]),
  ],
  startDate: new Date(Date.UTC(2023, 0, 1)),
  duration: "8Y",
  levels: TBScrubLevel.standard(),
  timeZone: "UTC",
  height: 420,
});
