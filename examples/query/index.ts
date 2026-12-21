import { TBInterval } from "timeblocks";
import { TBQueryEditor } from "timeblocks-ui";
import { element, themeSwitch } from "../shared/page";

themeSwitch();
new TBQueryEditor(element("editor"), {
  schedule: "// office hours\nDW(mon-fri) AND H(9-17) - DM(15)",
  timeZone: "UTC",
  preview: { startDate: new Date(Date.UTC(2023, 0, 1)), tickInterval: 3600, columnInterval: 86400, tickIntervals: [300, 3600, 86400, TBInterval.WEEK, TBInterval.MONTH], duration: "1Y", controls: true },
});
