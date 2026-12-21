import { TBDateLabels } from "./tbdatelabels";
import { DescribeGroup } from "./describegroup";
import { DescribeRuns } from "./describeruns";

/** Blocks joined by AND, kept by what they say so that they read in a fixed order. */
export class DescribeConj {
  /** the order the parts are written in */
  private static readonly KINDS = ["weekday", "monthday", "date", "month", "year", "time", "minute", "second", "repeat"];
  private static readonly ORDINALS: [number, number, string][] = [[1, 7, "1st"], [8, 14, "2nd"], [15, 21, "3rd"], [22, 28, "4th"], [25, 31, "last"]];

  private readonly parts: Map<string, DescribeGroup[]>;
  private readonly labels: TBDateLabels;

  private constructor(parts: Map<string, DescribeGroup[]>, labels: TBDateLabels) {
    this.parts = parts;
    this.labels = labels;
  }

  static of(kind: string, group: DescribeGroup, labels: TBDateLabels): DescribeConj {
    return new DescribeConj(new Map([[kind, [group]]]), labels);
  }

  /** how many kinds of part there are */
  get size(): number {
    return this.parts.size;
  }

  and(other: DescribeConj): DescribeConj {
    const parts = new Map<string, DescribeGroup[]>();
    for (const side of [this.parts, other.parts]) {
      for (const [kind, groups] of side) parts.set(kind, [...(parts.get(kind) ?? []), ...groups]);
    }
    return new DescribeConj(parts, this.labels);
  }

  /** one conjunction that holds either, when they differ in the values of one kind only */
  orMerge(other: DescribeConj): DescribeConj | null {
    const kinds = [...this.parts.keys()];
    if (kinds.length !== other.parts.size || kinds.some((kind) => !other.parts.has(kind))) return null;
    const differing = kinds.filter((kind) => this.render(kind) !== other.render(kind));
    if (differing.length === 0) return this;
    if (differing.length > 1) return null;
    const kind = differing[0];
    const mine = this.parts.get(kind)!;
    const theirs = other.parts.get(kind)!;
    if (mine.length !== 1 || theirs.length !== 1 || kind === "repeat") return null;
    const parts = new Map(this.parts);
    parts.set(kind, [mine[0].union(theirs[0])]);
    return new DescribeConj(parts, this.labels);
  }

  text(): string {
    const ordinal = this.ordinalWeekday();
    const out: string[] = [];
    for (const kind of DescribeConj.KINDS) {
      if (ordinal && kind === "monthday") continue;
      if (ordinal && kind === "weekday") {
        out.push(ordinal);
        continue;
      }
      if (this.parts.has(kind)) out.push(this.render(kind));
    }
    return out.join(" ");
  }

  /** `4th Thu` when one weekday is joined to days 22–28 of the month, and so on */
  private ordinalWeekday(): string | null {
    const weekday = this.parts.get("weekday");
    const monthday = this.parts.get("monthday");
    if (!weekday || !monthday || weekday.length !== 1 || monthday.length !== 1) return null;
    const days = weekday[0].values;
    const dates = monthday[0].values;
    if (!days || !dates || days.length !== 1) return null;
    const found = DescribeConj.ORDINALS.find(([lo, hi]) => dates.length === hi - lo + 1 && dates[0] === lo && dates[dates.length - 1] === hi);
    return found ? `${found[2]} ${this.labels.weekdayName(days[0], true)}` : null;
  }

  private render(kind: string): string {
    return this.parts.get(kind)!.map((group) => this.renderGroup(kind, group)).join(" and ");
  }

  private renderGroup(kind: string, group: DescribeGroup): string {
    const values = group.values;
    switch (kind) {
      case "weekday":
        return DescribeRuns.format(values!, (n) => this.labels.weekdayName(n, true), 1, 7);
      case "monthday":
        return (values!.length === 1 ? "day " : "days ") + DescribeRuns.format(values!, String, 1, 31);
      case "month":
        return (this.parts.size > 1 ? "in " : "") + DescribeRuns.format(values!, (n) => this.labels.monthName(n, true), 1, 12);
      case "year":
        return DescribeRuns.format(values!, String);
      case "minute":
        return "min " + DescribeRuns.format(values!, String, 0, 59);
      case "second":
        return "sec " + DescribeRuns.format(values!, String, 0, 59);
      default:
        return group.items.join(", ");
    }
  }
}
