import { Token } from "./token";
import { TokenType } from "./tokentype";
import { TBDateLabels } from "./tbdatelabels";
import { DescribeRepeat } from "./describerepeat";

type Parts = { y: number | null; m: number | null; d: number | null };
type Month = { y: number | null; m: number; a: number; b: number };

/** a date or range of dates as text, where it sorts, and the days of one month it is, if it is only that */
export interface DescribeDateEntry {
  text: string;
  at: number;
  month: Month | null;
}

/** The arguments of a D block as dates and ranges of dates, in date order. Days of one month that touch are joined. */
export class DescribeDates {
  static entries(args: Token[], labels: TBDateLabels): DescribeDateEntry[] {
    const key = (d: Parts) => (d.y ?? 0) * 10000 + (d.m as number) * 100 + (d.d ?? 0);
    const entries: DescribeDateEntry[] = [];
    for (const arg of args) {
      const data = arg.data.value;
      if (arg.type === TokenType.BLOCKARG_D_RANGE_MD || arg.type === TokenType.BLOCKARG_D_RANGE_YMD) {
        const { lhs, rhs } = data;
        const from = DescribeRepeat.date(lhs, labels);
        const to = DescribeRepeat.date(rhs, labels);
        const sameMonth = lhs.y === rhs.y && lhs.m === rhs.m && lhs.y === null;
        const within = lhs.y === rhs.y && lhs.m === rhs.m && lhs.d !== null && rhs.d !== null && lhs.d <= rhs.d;
        entries.push({
          text: sameMonth ? `${from}–${rhs.d}` : `${from}–${to}`,
          at: key(lhs),
          month: within ? { y: lhs.y, m: lhs.m, a: lhs.d, b: rhs.d } : null,
        });
      } else {
        entries.push({
          text: DescribeRepeat.date(data, labels),
          at: key(data),
          month: data.m !== null && data.d !== null ? { y: data.y, m: data.m, a: data.d, b: data.d } : null,
        });
      }
    }
    return entries;
  }

  /** the days of one month that touch or overlap joined into the first of them. A block's own arguments are put in date order first */
  static join(entries: DescribeDateEntry[], labels: TBDateLabels, sort: boolean): DescribeDateEntry[] {
    const out = sort ? [...entries].sort((a, b) => a.at - b.at) : [...entries];
    for (let changed = true; changed; ) {
      changed = false;
      for (let i = 0; i < out.length && !changed; i++) {
        for (let j = i + 1; j < out.length && !changed; j++) {
          const a = out[i].month;
          const b = out[j].month;
          if (!a || !b || a.y !== b.y || a.m !== b.m || b.a > a.b + 1 || a.a > b.b + 1) continue;
          const month = { ...a, a: Math.min(a.a, b.a), b: Math.max(a.b, b.b) };
          out[i] = { text: DescribeDates.text(month, labels), at: Math.min(out[i].at, out[j].at), month };
          out.splice(j, 1);
          changed = true;
        }
      }
    }
    return out;
  }

  /** the days a to b of one month as text: `Mar 5`, `Mar 5–10`, `2023-03-05–2023-03-10` */
  private static text(month: Month, labels: TBDateLabels): string {
    const date = (d: number) => DescribeRepeat.date({ y: month.y, m: month.m, d }, labels);
    if (month.a === month.b) return date(month.a);
    return month.y === null ? `${date(month.a)}–${month.b}` : `${date(month.a)}–${date(month.b)}`;
  }
}
