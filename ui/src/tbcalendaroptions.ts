import type { TBDateLabels } from "timeblocks";
import { TBCalendarView } from "./tbcalendarview";

/** options of a TBCalendar */
export interface TBCalendarOptions {
  /** what to show. Defaults to month */
  viewType?: TBCalendarView;
  /** a moment inside what to show. Defaults to now */
  displayDate?: Date;
  /** an IANA zone name. Defaults to the zone of the machine */
  timeZone?: string;
  /** a BCP 47 language tag. Defaults to the locale of the machine */
  locale?: string;
  /** the text of the calendar. Defaults to one made from timeZone and locale */
  labels?: TBDateLabels;
  /** show the header with the buttons, the title and the view switcher. Defaults to true */
  showNav?: boolean;
  /** seconds in a cell of the day and hour views. It must divide an hour. Defaults to 900 for a day and 60 for an hour */
  tickInterval?: number;
  /** called after the user changes the view or the date */
  onChange?: (state: { viewType: TBCalendarView; displayDate: Date }) => void;
}
