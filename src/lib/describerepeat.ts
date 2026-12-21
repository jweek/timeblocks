import { TBUnit } from "./tbunit";
import { TBDateLabels } from "./tbdatelabels";
import { DescribeTime } from "./describetime";

/** The text of an R block. */
export class DescribeRepeat {
  private static readonly NAMES: Record<string, string> = {
    Y: "year", M: "month", W: "week", D: "day", H: "hour", N: "min", S: "sec",
  };

  /** the date of a start, as `Dec 25`, `Mar 2023` or `2023-01-05`, or "" when it has none */
  static date(date: { d: number | null; m: number | null; y: number | null }, labels: TBDateLabels): string {
    const pad = (n: number) => String(n).padStart(2, "0");
    if (date.y !== null && date.m !== null && date.d !== null) return `${date.y}-${pad(date.m)}-${pad(date.d)}`;
    if (date.y !== null && date.m !== null) return `${labels.monthName(date.m, true)} ${date.y}`;
    if (date.y !== null) return String(date.y);
    if (date.m !== null && date.d !== null) return `${labels.monthName(date.m, true)} ${date.d}`;
    return "";
  }

  private static unit(count: number, units: number | null): string {
    const name = DescribeRepeat.NAMES[units === null ? "S" : TBUnit.getCode(units)] ?? "sec";
    return count === 1 || name === "min" || name === "sec" ? name : name + "s";
  }

  static text(data: any, labels: TBDateLabels): string {
    const { interval, duration, start, count } = data;
    const unitCode = interval.units === null ? "S" : TBUnit.getCode(interval.units);
    let text = interval.value === 1 ? `every ${DescribeRepeat.unit(1, interval.units)}` : `every ${interval.value} ${DescribeRepeat.unit(interval.value, interval.units)}`;
    text += ` for ${duration.value} ${DescribeRepeat.unit(duration.value, duration.units)}`;
    const date = DescribeRepeat.date(start.date, labels);
    const time = start.time ? DescribeTime.clock(start.time) : "";
    const from = [date, time].filter(Boolean).join(" ");
    if (from) text += ` from ${from}`;
    if (!date && time) text += " each day";
    else if (date && start.date.y === null && !(unitCode === "Y" && interval.value === 1)) text += " each year";
    if (count > 0) text += `, ${count} ${count === 1 ? "time" : "times"}`;
    else if (count < 0) text += `, ${-count} ${count === -1 ? "time" : "times"} ending at ${from}`;
    return text;
  }
}
