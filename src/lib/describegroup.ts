import { DescribeSpan } from "./describespan";
import { DescribeDates, DescribeDateEntry } from "./describedates";
import { TBDateLabels } from "./tbdatelabels";

/** One part of a conjunction: numbers that are written as runs, or ready-made items. */
export class DescribeGroup {
  readonly values: number[] | null;
  readonly items: string[];
  /** the times of day the items are, when they are times */
  readonly spans: DescribeSpan[] | null;
  /** the dates the items are, when they are dates, and the labels they were written with */
  readonly dates: DescribeDateEntry[] | null;
  private readonly labels: TBDateLabels | null;

  constructor(values: number[] | null, items: string[], spans: DescribeSpan[] | null = null, dates: DescribeDateEntry[] | null = null, labels: TBDateLabels | null = null) {
    this.values = values;
    this.items = items;
    this.spans = spans;
    this.dates = dates;
    this.labels = labels;
  }

  /** dates, with the days of one month that touch joined */
  static ofDates(entries: DescribeDateEntry[], labels: TBDateLabels, sort: boolean = true): DescribeGroup {
    const joined = DescribeDates.join(entries, labels, sort);
    return new DescribeGroup(null, joined.map((entry) => entry.text), null, joined, labels);
  }

  /** times of day, with those that touch joined */
  static ofSpans(spans: DescribeSpan[]): DescribeGroup {
    const joined = DescribeSpan.join(spans);
    return new DescribeGroup(null, joined.map((span) => span.text), joined);
  }

  static ofValues(values: number[]): DescribeGroup {
    return new DescribeGroup(values, []);
  }

  static ofItems(items: string[]): DescribeGroup {
    return new DescribeGroup(null, items);
  }

  /** the values and items of both */
  union(other: DescribeGroup): DescribeGroup {
    if (this.values && other.values) {
      return DescribeGroup.ofValues([...new Set([...this.values, ...other.values])].sort((a, b) => a - b));
    }
    if (this.dates && other.dates) return DescribeGroup.ofDates([...this.dates, ...other.dates], this.labels!, false);
    if (this.spans && other.spans) return DescribeGroup.ofSpans([...this.spans, ...other.spans]);
    return DescribeGroup.ofItems([...this.items, ...other.items]);
  }
}
