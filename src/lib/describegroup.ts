/** One part of a conjunction: numbers that are written as runs, or ready-made items. */
export class DescribeGroup {
  readonly values: number[] | null;
  readonly items: string[];

  constructor(values: number[] | null, items: string[]) {
    this.values = values;
    this.items = items;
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
    return DescribeGroup.ofItems([...this.items, ...other.items]);
  }
}
