import { TimeBlocks } from "timeblocks";
import { TBCalendar, TBCalendarSchedule } from "timeblocks-ui";
import { element, themeSwitch } from "../shared/page";

themeSwitch();
const calendar = new TBCalendar(element("calendar"), {
  viewType: "month",
  displayDate: new Date(Date.UTC(2023, 0, 5, 12)),
  timeZone: "America/New_York",
});
calendar.addSchedule(new TBCalendarSchedule(new TimeBlocks("DW(mon-fri) AND H(9-17) - DM(15)", { timeZone: "America/New_York" }), "work", "Work hours"));
calendar.addSchedule(new TBCalendarSchedule(new TimeBlocks("DM(15)", { timeZone: "America/New_York" }), "holiday", "Payday"));
