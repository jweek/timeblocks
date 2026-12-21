import { TBError } from "./tberror";

/**
 * @class TBInstant
 * @classdesc A moment in time: a valid Date, in whole seconds, that is far enough from the
 * edge of what a Date can hold for the zone math to look a day either side of it.
 * Every public method takes a Date and turns it into a TBInstant once, at the door.
 */
export class TBInstant {
  /** the most a Date can hold, with two days to spare for looking either side of it */
  static readonly MAX_MS = 8.64e15 - 2 * 86400000;

  /** milliseconds since 1970, always a whole number of seconds */
  readonly ms: number;

  private constructor(ms: number) {
    this.ms = ms;
  }

  /**
   * @param date - a valid Date. Milliseconds are dropped
   * @throws {TBError} if it is not a valid Date
   */
  static of(date: unknown): TBInstant {
    if (
      Object.prototype.toString.call(date) !== "[object Date]" ||
      isNaN((date as Date).getTime())
    ) {
      throw new TBError("Invalid date");
    }
    return new TBInstant(Math.floor((date as Date).getTime() / 1000) * 1000);
  }

  /** an instant from milliseconds. Milliseconds past the whole second are dropped */
  static ofMs(ms: number): TBInstant {
    return new TBInstant(Math.floor(ms / 1000) * 1000);
  }

  /** seconds since 1970 */
  get seconds(): number {
    return this.ms / 1000;
  }

  toDate(): Date {
    return new Date(this.ms);
  }
}
