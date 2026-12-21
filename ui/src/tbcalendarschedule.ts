import { TBError, TimeBlocks } from "timeblocks";

/** A schedule shown by a calendar, with the type that sets its color and the text for its tooltip. */
export class TBCalendarSchedule {
  readonly timeBlocks: TimeBlocks;
  /** names the color: the cells are drawn in --tb-sched-<type>, or --tb-active when there is no such variable */
  readonly type: string;
  readonly title: string;
  readonly description: string;
  private readonly zones = new Map<string, TimeBlocks>();

  constructor(timeBlocks: TimeBlocks, type: string = "default", title: string = "", description: string = "") {
    if (!(timeBlocks instanceof TimeBlocks)) throw new TypeError("Expected a TimeBlocks");
    if (!/^[a-z0-9_-]+$/i.test(type)) throw new TBError("A schedule type may hold letters, digits, - and _");
    this.timeBlocks = timeBlocks;
    this.type = type;
    this.title = title;
    this.description = description;
    this.zones.set(timeBlocks.timeZone, timeBlocks);
  }

  /** the schedule evaluated on the clock of another zone */
  inZone(timeZone: string): TimeBlocks {
    let found = this.zones.get(timeZone);
    if (!found) {
      found = new TimeBlocks(this.timeBlocks.schedule, { timeZone });
      this.zones.set(timeZone, found);
    }
    return found;
  }
}
