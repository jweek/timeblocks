import { TBInstant } from "./tbinstant";
import { TBZone } from "./tbzone";

/**
 * Text for dates and times in one zone and one locale. A thin layer over Intl.DateTimeFormat, so
 * the wording, order and 12 or 24 hour clock follow the locale as they do everywhere else in
 * JavaScript. To change the output, make a subclass and override a method.
 */
export class TBDateLabels {
  readonly zone: TBZone;
  /** a BCP 47 language tag such as "en-US". Undefined follows the machine */
  readonly locale: string | undefined;
  private readonly formats = new Map<string, Intl.DateTimeFormat>();

  /**
   * @param zone a TBZone, or an IANA name. Defaults to the zone of the machine
   * @param locale a BCP 47 language tag. Defaults to the locale of the machine
   */
  constructor(zone?: TBZone | string, locale?: string) {
    this.zone = zone instanceof TBZone ? zone : TBZone.of(zone);
    this.locale = locale;
  }

  /** "Jan 2, 2023" */
  date(date: Date): string {
    return this.format(date, { year: "numeric", month: "short", day: "numeric" });
  }

  /** "Mon, Jan 2" */
  dayOfWeek(date: Date): string {
    return this.format(date, { weekday: "short", month: "short", day: "numeric" });
  }

  /** "9:00 AM" */
  time(date: Date): string {
    return this.format(date, { hour: "numeric", minute: "2-digit" });
  }

  /** "Jan 2, 2023, 9:00 AM" */
  dateTime(date: Date): string {
    return this.format(date, {
      year: "numeric", month: "short", day: "numeric", hour: "numeric", minute: "2-digit",
    });
  }

  /** "January 2023", the title of a month view */
  monthYear(date: Date): string {
    return this.format(date, { year: "numeric", month: "long" });
  }

  /** "2023", the title of a year view */
  year(date: Date): string {
    return this.format(date, { year: "numeric" });
  }

  /** the name of a month, 1 to 12 */
  monthName(month: number, short: boolean = false): string {
    return this.name({ month: short ? "short" : "long" }, Date.UTC(2023, month - 1, 15));
  }

  /** the name of a weekday, 1 (Mon) to 7 (Sun) */
  weekdayName(weekday: number, short: boolean = false): string {
    // 2023-01-02 was a Monday
    return this.name({ weekday: short ? "short" : "long" }, Date.UTC(2023, 0, 1 + weekday));
  }

  /** "Jan 2, 2023, 9:00 AM – 5:00 PM" on one day, both ends in full across days */
  span(from: Date, to: Date): string {
    TBInstant.of(from);
    TBInstant.of(to);
    return this.formatter({
      year: "numeric", month: "short", day: "numeric", hour: "numeric", minute: "2-digit",
    }).formatRange(from, to);
  }

  private format(date: Date, options: Intl.DateTimeFormatOptions): string {
    TBInstant.of(date);
    return this.formatter(options).format(date);
  }

  private name(options: Intl.DateTimeFormatOptions, utcMs: number): string {
    // names do not depend on the zone, so read them in UTC
    return new Intl.DateTimeFormat(this.locale, { ...options, timeZone: "UTC" }).format(utcMs);
  }

  private formatter(options: Intl.DateTimeFormatOptions): Intl.DateTimeFormat {
    const key = JSON.stringify(options);
    let formatter = this.formats.get(key);
    if (!formatter) {
      formatter = new Intl.DateTimeFormat(this.locale, { ...options, timeZone: this.zone.name });
      this.formats.set(key, formatter);
    }
    return formatter;
  }
}
