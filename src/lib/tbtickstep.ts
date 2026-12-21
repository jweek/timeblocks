import { TBError } from "./tberror";
import { TBInterval } from "./tbinterval";

/**
 * @class TBTickStep
 * @classdesc How far one tick runs on the wall clock: a number of calendar months, or of seconds.
 * A whole number of years or months steps the calendar, which varies in length. Anything else is
 * the same number of seconds each time.
 */
export class TBTickStep {
  readonly months: number;
  readonly seconds: number;

  private constructor(months: number, seconds: number) {
    this.months = months;
    this.seconds = seconds;
  }

  /**
   * @param interval - a whole number of seconds, 1 or more
   * @throws {TBError} if it is not
   */
  static of(interval: unknown): TBTickStep {
    if (typeof interval !== "number" || !Number.isInteger(interval) || interval < 1) {
      throw new TBError("tickInterval must be a whole number of seconds, 1 or more");
    }
    if (interval % TBInterval.YEAR === 0) {
      return new TBTickStep((interval / TBInterval.YEAR) * 12, 0);
    }
    if (interval % TBInterval.MONTH === 0) {
      return new TBTickStep(interval / TBInterval.MONTH, 0);
    }
    return new TBTickStep(0, interval);
  }

  /** the wall seconds one tick later. A month that is too short for the day overflows as setUTCMonth does */
  addTo(wall: number): number {
    if (!this.months) return wall + this.seconds;
    const d = new Date(wall * 1000);
    d.setUTCMonth(d.getUTCMonth() + this.months);
    return d.getTime() / 1000;
  }
}
