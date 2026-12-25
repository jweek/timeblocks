import { TBError, TBZone } from "timeblocks";

/**
 * A length of time written as terms, such as "1W + 1D" or "1Y + 1M - 3D". Years and months count
 * on the calendar of a zone, the other units on its wall clock.
 */
export class TBDuration {
  private static readonly UNITS: Record<string, string> = {
    Y: "years", YEAR: "years", YEARS: "years", M: "months", MONTH: "months", MONTHS: "months",
    W: "weeks", WEEK: "weeks", WEEKS: "weeks", D: "days", DAY: "days", DAYS: "days",
    H: "hours", HOUR: "hours", HOURS: "hours", N: "minutes", MINUTE: "minutes", MINUTES: "minutes",
    S: "seconds", SECOND: "seconds", SECONDS: "seconds",
  };
  private static readonly ORDER = ["years", "months", "weeks", "days", "hours", "minutes", "seconds"] as const;
  private static readonly LETTER = { years: "Y", months: "M", weeks: "W", days: "D", hours: "H", minutes: "N", seconds: "S" };
  private static readonly SECONDS = { weeks: 604800, days: 86400, hours: 3600, minutes: 60, seconds: 1 };

  readonly years: number;
  readonly months: number;
  readonly weeks: number;
  readonly days: number;
  readonly hours: number;
  readonly minutes: number;
  readonly seconds: number;

  private constructor(counts: Record<(typeof TBDuration.ORDER)[number], number>) {
    this.years = counts.years;
    this.months = counts.months;
    this.weeks = counts.weeks;
    this.days = counts.days;
    this.hours = counts.hours;
    this.minutes = counts.minutes;
    this.seconds = counts.seconds;
  }

  /** @throws TBError when the text is not terms such as "1W + 1D" or "1Y - 3D" */
  static parse(text: string): TBDuration {
    if (typeof text !== "string" || !text.trim()) throw new TBError("A duration needs at least one term, such as 1W");
    const counts = { years: 0, months: 0, weeks: 0, days: 0, hours: 0, minutes: 0, seconds: 0 };
    // the text is the first term, then a sign and a term, again and again
    const parts = text.split(/\s*([+-])\s*/);
    for (let i = 0; i < parts.length; i += 2) {
      const term = parts[i].trim();
      const sign = i === 0 ? 1 : parts[i - 1] === "-" ? -1 : 1;
      const match = term.match(/^(\d+)\s*([A-Za-z]+)$/);
      if (!match) throw new TBError(`A duration term is a number and a unit, such as 1W. Can't read "${term}"`);
      const unit = TBDuration.UNITS[match[2].toUpperCase()];
      if (!unit) throw new TBError(`"${match[2]}" is not a unit. Use Y, M, W, D, H, N or S`);
      const count = Number(match[1]);
      if (count < 1) throw new TBError(`A duration term is 1 or more. Can't use "${term}"`);
      counts[unit as keyof typeof counts] += sign * count;
    }
    return new TBDuration(counts);
  }

  /** a span of whole seconds, written as weeks, days, hours, minutes and seconds */
  static of(seconds: number): TBDuration {
    if (!Number.isInteger(seconds) || seconds < 1) throw new TBError("A duration is a whole number of seconds, 1 or more");
    const counts = { years: 0, months: 0, weeks: 0, days: 0, hours: 0, minutes: 0, seconds: 0 };
    let left = seconds;
    for (const unit of ["weeks", "days", "hours", "minutes", "seconds"] as const) {
      counts[unit] = Math.floor(left / TBDuration.SECONDS[unit]);
      left -= counts[unit] * TBDuration.SECONDS[unit];
    }
    return new TBDuration(counts);
  }

  /** the instant this long after `start`, counted on the calendar and wall clock of the zone */
  addTo(start: Date, zone: TBZone): Date {
    const date = new Date(zone.wallSeconds(start.getTime()) * 1000);
    date.setUTCFullYear(date.getUTCFullYear() + this.years);
    date.setUTCMonth(date.getUTCMonth() + this.months);
    const wall =
      date.getTime() / 1000 +
      this.weeks * TBDuration.SECONDS.weeks + this.days * TBDuration.SECONDS.days +
      this.hours * TBDuration.SECONDS.hours + this.minutes * TBDuration.SECONDS.minutes + this.seconds;
    return new Date(zone.instantMs(wall, true));
  }

  /** the added terms, then the taken ones, each largest unit first, such as "1Y + 1M - 3D" */
  toString(): string {
    const used = TBDuration.ORDER.filter((unit) => this[unit] !== 0);
    const text = (unit: (typeof TBDuration.ORDER)[number]) => Math.abs(this[unit]) + TBDuration.LETTER[unit];
    const added = used.filter((unit) => this[unit] > 0).map(text).join(" + ");
    const taken = used.filter((unit) => this[unit] < 0).map((unit) => " - " + text(unit)).join("");
    return added + taken;
  }
}
