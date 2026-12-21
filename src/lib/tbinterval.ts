import { TBIntervalValues } from "./tbintervalvalues";
import { TBUnit } from "./tbunit";

/**
 * @class TBInterval
 * @classdesc A convenience class for working with time intervals. The class
 * provides a set of static fields for common time intervals. All values are in
 * seconds.
 * @example TBInterval.SECOND // 1
 * @example TBInterval.MINUTE // 60
 * @example TBInterval.DAY // 86400
 * @field UNKNOWN - unknown interval
 * @field SECOND - 1 second
 * @field S - 1 second
 * @field S1 - 1 second
 * @field S2 - 2 seconds
 * @field S3 - 3 seconds
 * @field S4 - 4 seconds
 * @field S5 - 5 seconds
 * @field S10 - 10 seconds
 * @field S15 - 15 seconds
 * @field S30 - 30 seconds
 * @field MINUTE - 1 minute
 * @field N - 1 minute
 * @field N1 - 1 minute
 * @field N2 - 2 minutes
 * @field N3 - 3 minutes
 * @field N4 - 4 minutes
 * @field N5 - 5 minutes
 * @field N10 - 10 minutes
 * @field N15 - 15 minutes
 * @field N30 - 30 minutes
 * @field HOUR - 1 hour
 * @field H - 1 hour
 * @field H1 - 1 hour
 * @field H2 - 2 hours
 * @field H4 - 4 hours
 * @field H6 - 6 hours
 * @field H8 - 8 hours
 * @field H12 - 12 hours
 * @field DAY - 1 day
 * @field D - 1 day
 * @field D1 - 1 day
 * @field D2 - 2 days
 * @field D3 - 3 days
 * @field D4 - 4 days
 * @field D5 - 5 days
 * @field D6 - 6 days
 * @field D7 - 7 days
 * @field D14 - 14 days
 * @field D21 - 21 days
 * @field D28 - 28 days
 * @field WEEK - 1 week
 * @field W - 1 week
 * @field W1 - 1 week
 * @field W2 - 2 weeks
 * @field W3 - 3 weeks
 * @field W4 - 4 weeks
 * @field MONTH - 1 month
 * @field M - 1 month
 * @field M1 - 1 month
 * @field M2 - 2 months
 * @field M3 - 3 months
 * @field M6 - 6 months
 * @field YEAR - 1 year
 * @field Y - 1 year
 * @field Y1 - 1 year
 * @field Y2 - 2 years
 * @field Y3 - 3 years
 * @field Y5 - 5 years
 * @field MAX - 5 years
 * @field values - array of all interval values
 */
export class TBInterval {
  static UNKNOWN = TBIntervalValues.UNKNOWN;
  static SECOND = TBIntervalValues.SECOND;
  static S = TBIntervalValues.SECOND;
  static S1 = TBIntervalValues.SECOND;
  static S2 = TBIntervalValues.S2;
  static S3 = TBIntervalValues.S3;
  static S4 = TBIntervalValues.S4;
  static S5 = TBIntervalValues.S5;
  static S10 = TBIntervalValues.S10;
  static S15 = TBIntervalValues.S15;
  static S30 = TBIntervalValues.S30;
  static MINUTE = TBIntervalValues.MINUTE;
  static N = TBIntervalValues.MINUTE;
  static N1 = TBIntervalValues.MINUTE;
  static N2 = TBIntervalValues.N2;
  static N3 = TBIntervalValues.N3;
  static N4 = TBIntervalValues.N4;
  static N5 = TBIntervalValues.N5;
  static N10 = TBIntervalValues.N10;
  static N15 = TBIntervalValues.N15;
  static N30 = TBIntervalValues.N30;
  static HOUR = TBIntervalValues.HOUR;
  static H = TBIntervalValues.HOUR;
  static H1 = TBIntervalValues.HOUR;
  static H2 = TBIntervalValues.H2;
  static H4 = TBIntervalValues.H4;
  static H6 = TBIntervalValues.H6;
  static H8 = TBIntervalValues.H8;
  static H12 = TBIntervalValues.H12;
  static DAY = TBIntervalValues.DAY;
  static D = TBIntervalValues.DAY;
  static D1 = TBIntervalValues.DAY;
  static D2 = TBIntervalValues.D2;
  static D3 = TBIntervalValues.D3;
  static D4 = TBIntervalValues.D4;
  static D5 = TBIntervalValues.D5;
  static D6 = TBIntervalValues.D6;
  static D7 = TBIntervalValues.D7;
  static D14 = TBIntervalValues.D14;
  static D21 = TBIntervalValues.D21;
  static D28 = TBIntervalValues.D28;
  static WEEK = TBIntervalValues.WEEK;
  static W = TBIntervalValues.WEEK;
  static W1 = TBIntervalValues.WEEK;
  static W2 = TBIntervalValues.W2;
  static W3 = TBIntervalValues.W3;
  static W4 = TBIntervalValues.W4;
  static MONTH = TBIntervalValues.MONTH;
  static M = TBIntervalValues.MONTH;
  static M1 = TBIntervalValues.MONTH;
  static M2 = TBIntervalValues.M2;
  static M3 = TBIntervalValues.M3;
  static M6 = TBIntervalValues.M6;
  static YEAR = TBIntervalValues.YEAR;
  static Y = TBIntervalValues.YEAR;
  static Y1 = TBIntervalValues.YEAR;
  static Y2 = TBIntervalValues.Y2;
  static Y3 = TBIntervalValues.Y3;
  static Y5 = TBIntervalValues.Y5;
  static MAX = TBIntervalValues.MAX;

  static values = TBIntervalValues;

  private static getDescriptionBase(interval: number): string | null {
    switch (interval) {
      case TBIntervalValues.SECOND:
        return "second";
      case TBIntervalValues.MINUTE:
        return "minute";
      case TBIntervalValues.HOUR:
        return "hour";
      case TBIntervalValues.DAY:
        return "day";
      case TBIntervalValues.WEEK:
        return "week";
      case TBIntervalValues.MONTH:
        return "month";
      case TBIntervalValues.YEAR:
        return "year";
      default:
        return null;
    }
  }

  /**
   * get value and units from a string
   * @param str
   * @returns { value: number, units: number }
   * @example TBInterval.getValueAndUnits("1m") // { value: 1, units: 60 }
   */
  static getValueAndUnits(str: string): { value: number; units: number } {
    let retval: { value: number; units: number } = { value: 0, units: 0 };
    let digits = str.replace(/\D/g, "");
    let code = str.replace(/[\d\s]/g, "");
    let units = TBUnit.getFromCode(code);
    let value = parseInt(digits);
    if (!isNaN(value)) {
      retval.value = value;
    }
    retval.units = units;
    return retval;
  }

  /**
   * get the description of the interval
   * @param interval
   * @returns string description of the interval
   */
  static getDescription(interval: number): string {
    for (const value of Object.values(TBIntervalValues) as number[]) {
      if (interval % value === 0) {
        const quotient = interval / value;
        const descriptionBase = TBInterval.getDescriptionBase(value);
        if (descriptionBase) {
          return `${quotient} ${descriptionBase}${quotient > 1 ? "s" : ""}`;
        }
      }
    }
    return "Unknown";
  }

  /**
   * get the interval code
   * @param interval
   * @returns string interval code
   */
  static getIntervalCode(interval: number): string {
    switch (interval) {
      case TBIntervalValues.SECOND:
        return "S";
      case TBIntervalValues.MINUTE:
        return "N";
      case TBIntervalValues.HOUR:
        return "H";
      case TBIntervalValues.DAY:
        return "D";
      case TBIntervalValues.WEEK:
        return "W";
      case TBIntervalValues.MONTH:
        return "M";
      case TBIntervalValues.YEAR:
        return "Y";
      default:
        return "UNKNOWN";
    }
  }

  static getCommonIntervals(): number[] {
    return [
      TBIntervalValues.SECOND,
      TBIntervalValues.SECOND * 30,
      TBIntervalValues.MINUTE,
      TBIntervalValues.MINUTE * 5,
      TBIntervalValues.MINUTE * 10,
      TBIntervalValues.HOUR,
      TBIntervalValues.DAY,
      TBIntervalValues.WEEK,
      TBIntervalValues.MONTH,
      TBIntervalValues.YEAR,
    ];
  }

  static getAbbreviation(interval: number): string {
    switch (interval) {
      case TBIntervalValues.SECOND:
        return "1s";
      case TBIntervalValues.SECOND * 2:
        return "2s";
      // ... add cases for all other intervals...
      default:
        return "?";
    }
  }
}
