/** A number as an English ordinal: 1st, 2nd, 3rd, 4th, 11th, 21st. */
export class DescribeOrdinal {
  static of(n: number): string {
    const tens = n % 100;
    if (tens >= 11 && tens <= 13) return n + "th";
    return n + (["th", "st", "nd", "rd"][n % 10] ?? "th");
  }
}
