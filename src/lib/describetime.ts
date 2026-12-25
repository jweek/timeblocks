import { Token } from "./token";
import { TokenType } from "./tokentype";
import { DescribeRuns } from "./describeruns";
import { DescribeSpan } from "./describespan";

/** Times of day as text, on a 24 hour clock. */
export class DescribeTime {
  /** `9`, `9:30` or `9:30:15` from a time as written */
  static clock(text: string): string {
    const parts = String(text).split(":").map(Number);
    const pad = (n: number) => String(n).padStart(2, "0");
    if (parts.length === 1) return String(parts[0]);
    if (parts.length === 2) return `${parts[0]}:${pad(parts[1])}`;
    return `${parts[0]}:${pad(parts[1])}:${pad(parts[2])}`;
  }

  /** the seconds into the day of a time as written, to sort by */
  static seconds(text: string): number {
    const [h, n = 0, s = 0] = String(text).split(":").map(Number);
    return h * 3600 + n * 60 + s;
  }

  /** the hours as spans, such as `9–17`, an hour `9–10`, and a wrapped span `22–2` */
  static hours(values: number[]): DescribeSpan[] {
    return DescribeRuns.runs(values, 0, 23).map((run) => {
      const end = run[run.length - 1] + 1;
      return new DescribeSpan(run[0] * 3600, end * 3600, false, String(run[0]), String(end));
    });
  }

  /** one argument of a T block as a span or a point */
  static item(arg: Token): DescribeSpan {
    const data = arg.data.value;
    switch (arg.type) {
      case TokenType.BLOCKARG_T_H:
        return DescribeTime.hour(Number(data));
      case TokenType.BLOCKARG_T_N:
      case TokenType.BLOCKARG_T_S:
        return DescribeSpan.ofPoint(DescribeTime.seconds(data), DescribeTime.clock(data));
      default: {
        const lhs = DescribeTime.clock(data.lhs);
        const rhs = DescribeTime.clock(data.rhs);
        const from = DescribeTime.seconds(data.lhs);
        if (from === DescribeTime.seconds(data.rhs)) {
          // a range with equal ends is the point, or the hour
          return lhs.includes(":") ? DescribeSpan.ofPoint(from, lhs) : DescribeTime.hour(Number(lhs));
        }
        return new DescribeSpan(from, DescribeTime.seconds(data.rhs), false, lhs, rhs);
      }
    }
  }

  /** the span of one whole hour, `9–10` */
  private static hour(h: number): DescribeSpan {
    return new DescribeSpan(h * 3600, (h + 1) * 3600, false, String(h), String(h + 1));
  }
}
