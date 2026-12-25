import { TBInterval } from "./tbinterval";

/** A length of time: a number of seconds, or of calendar months. */
export class Duration {
  constructor(readonly seconds: number, readonly months: number) {}

  /** the span of `value` units. A unit is TBInterval.M or Y for months or years, otherwise seconds */
  static of(value: number, unit: number): Duration {
    if (unit === TBInterval.M) return new Duration(0, value);
    if (unit === TBInterval.Y) return new Duration(0, value * 12);
    return new Duration(value * unit, 0);
  }

  /** the moment `times` of this span after t. A month too short for the day gives the last day of it */
  add(t: number, times: number): number {
    if (!this.months) return t + this.seconds * times;
    const date = new Date(t * 1000);
    const month = date.getUTCMonth() + this.months * times;
    const year = date.getUTCFullYear();
    const lastDay = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
    date.setUTCFullYear(year, month, Math.min(date.getUTCDate(), lastDay));
    return date.getTime() / 1000;
  }

  /**
   * whether an occurrence every this span, lasting `lasts`, always lasts until the next one starts or
   * later. a span of months varies in length, so a mix of months and seconds is judged by the
   * shortest and longest a month can be
   */
  joins(lasts: Duration): boolean {
    if (this.months && lasts.months) return lasts.months >= this.months;
    if (!this.months && !lasts.months) return lasts.seconds >= this.seconds;
    if (this.months) return lasts.seconds >= 31 * TBInterval.DAY * this.months;
    return this.seconds <= 28 * TBInterval.DAY * lasts.months;
  }

  /** about how long the span is, in seconds */
  get length(): number {
    return this.seconds || this.months * 30.4375 * TBInterval.DAY;
  }
}
