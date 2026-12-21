import { TBUnitValue } from "./tbunitvalue";

export class TBUnit {
  private static readonly codes: { [key: string]: TBUnitValue } = {
    S: TBUnitValue.SECOND,
    N: TBUnitValue.MINUTE,
    H: TBUnitValue.HOUR,
    D: TBUnitValue.DAY,
    W: TBUnitValue.WEEK,
    M: TBUnitValue.MONTH,
    Y: TBUnitValue.YEAR,
    SECOND: TBUnitValue.SECOND,
    SECONDS: TBUnitValue.SECOND,
    MINUTE: TBUnitValue.MINUTE,
    MINUTES: TBUnitValue.MINUTE,
    HOUR: TBUnitValue.HOUR,
    HOURS: TBUnitValue.HOUR,
    DAY: TBUnitValue.DAY,
    DAYS: TBUnitValue.DAY,
    WEEK: TBUnitValue.WEEK,
    WEEKS: TBUnitValue.WEEK,
    MONTH: TBUnitValue.MONTH,
    MONTHS: TBUnitValue.MONTH,
    YEAR: TBUnitValue.YEAR,
    YEARS: TBUnitValue.YEAR,
  };

  static UNKNOWN = TBUnitValue.UNKNOWN;
  static SECOND = TBUnitValue.SECOND;
  static MINUTE = TBUnitValue.MINUTE;
  static HOUR = TBUnitValue.HOUR;
  static DAY = TBUnitValue.DAY;
  static WEEK = TBUnitValue.WEEK;
  static MONTH = TBUnitValue.MONTH;
  static YEAR = TBUnitValue.YEAR;

  static values = TBUnitValue;

  static getCode(unit: number): string {
    const entry = Object.entries(TBUnit.codes).find(
      ([key, value]) => value === unit
    );
    return entry ? entry[0] : "UNKNOWN";
  }

  static getFromCode(unitCode: string): TBUnitValue {
    return TBUnit.codes[unitCode.toUpperCase()] || TBUnitValue.UNKNOWN;
  }
}
