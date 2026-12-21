import { TBDateLabels } from "./tbdatelabels";
import { DescribeGroup } from "./describegroup";
import { DescribeOrdinal } from "./describeordinal";
import { DescribeRuns } from "./describeruns";

/** Blocks joined by AND, kept by what they say so that they read in a fixed order. */
export class DescribeConj {
  /** the order the parts are written in */
  private static readonly KINDS = ["weekday", "monthday", "reverseday", "date", "month", "year", "time", "minute", "second", "repeat"];
  private static readonly ORDINALS: [number, number, string][] = [[1, 7, "1st"], [8, 14, "2nd"], [15, 21, "3rd"], [22, 28, "4th"], [25, 31, "last"]];
  /** the same weeks counted from the end of the month */
  private static readonly REVERSE_ORDINALS: [number, number, string][] = [[1, 7, "last"], [8, 14, "2nd last"], [15, 21, "3rd last"], [22, 28, "4th last"]];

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
    const [ordinal, joined] = this.ordinalWeekday();
    const out: string[] = [];
    for (const kind of DescribeConj.KINDS) {
      if (ordinal && kind === joined) continue;
      if (ordinal && kind === "weekday") {
        out.push(ordinal);
        continue;
      }
      if (this.parts.has(kind)) out.push(this.render(kind));
    }
    return out.join(" ");
  }

  /** `4th Thu` when one weekday is joined to days 22–28 of the month, `last Thu` to the last seven days (`RDM(1-7)`), and so on. Gives the text and the kind it replaces */
  private ordinalWeekday(): [string | null, string] {
    const weekday = this.parts.get("weekday");
    if (!weekday || weekday.length !== 1) return [null, ""];
    const days = weekday[0].values;
    if (!days || days.length !== 1) return [null, ""];
    if (this.parts.has("monthday") && this.parts.has("reverseday")) return [null, ""];
    for (const [kind, ordinals] of [["monthday", DescribeConj.ORDINALS], ["reverseday", DescribeConj.REVERSE_ORDINALS]] as const) {
      const groups = this.parts.get(kind);
      if (!groups || groups.length !== 1) continue;
      const dates = groups[0].values;
      if (!dates) continue;
      const found = ordinals.find(([lo, hi]) => dates.length === hi - lo + 1 && dates[0] === lo && dates[dates.length - 1] === hi);
      if (found) return [`${found[2]} ${this.labels.weekdayName(days[0], true)}`, kind];
    }
    return [null, ""];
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
      case "reverseday":
        return DescribeConj.reverseDays(values!);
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

  /** the days counted back from the last: `last day`, `2nd last day`, `last 3 days`, `2nd last to 4th last day` */
  private static reverseDays(values: number[]): string {
    const out: string[] = [];
    for (const run of DescribeRuns.runs(values)) {
      const first = run[0];
      const last = run[run.length - 1];
      const name = (n: number) => (n === 1 ? "last" : DescribeOrdinal.of(n) + " last");
      if (run.length === 1) out.push(name(first) + " day");
      else if (first === 1) out.push(`last ${run.length} days`);
      else out.push(`${name(first)} to ${name(last)} day`);
    }
    return out.join(", ");
  }
}
