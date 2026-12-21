import { TBInterval } from "./tbinterval";

/** Reads and checks the time text of a schedule, such as 9:30. */
export class TBTimeText {


  static timeToSeconds(timeStr: string): number {
    const parts = timeStr.split(":").map((part) => parseInt(part, 10));

    if (parts.length === 1) {
      return parts[0] * 3600;
    } else if (parts.length === 2) {
      return parts[0] * 3600 + parts[1] * 60;
    } else {
      return parts[0] * 3600 + parts[1] * 60 + parts[2];
    }
  }

  static isTimeFormat(timeString: string): boolean {
    // Regular expression to match valid time formats
    // Matches hours (0-23), optional minutes (0-59), and optional seconds (0-59)
    const validTimeFormat =
      /^([01]?[0-9]|2[0-3])(?::([0-5]?[0-9])(?::([0-5]?[0-9]))?)?$/;
    let retval = validTimeFormat.test(timeString);
    return retval;
  }

  /**
   *
   * @param {*} timeStr
   * @returns TBInterval representing the precision of the time string (H, N, S, UNKNOWN)
   */
  static getTimePrecisionInterval(timeStr: string): number {
    if (this.isTimeFormat(timeStr) === false) {
      return TBInterval.UNKNOWN;
    }
    let level = 1;
    if (timeStr.includes(":")) level++;
    if (timeStr.includes(":", 3)) level++;
    switch (level) {
      case 1:
        return TBInterval.H;
      case 2:
        return TBInterval.N;
      case 3:
        return TBInterval.S;
    }
    return TBInterval.UNKNOWN;
  }}
