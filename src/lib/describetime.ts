import { Token } from "./token";
import { TokenType } from "./tokentype";
import { DescribeRuns } from "./describeruns";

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
  static hours(values: number[]): string[] {
    return DescribeRuns.runs(values, 0, 23).map((run) => `${run[0]}–${run[run.length - 1] + 1}`);
  }

  /** the text of one argument of a T block, and the time it starts at */
  static item(arg: Token): { text: string; at: number } {
    const data = arg.data.value;
    switch (arg.type) {
      case TokenType.BLOCKARG_T_H:
        return { text: `${Number(data)}–${Number(data) + 1}`, at: DescribeTime.seconds(data) };
      case TokenType.BLOCKARG_T_N:
      case TokenType.BLOCKARG_T_S:
        return { text: DescribeTime.clock(data), at: DescribeTime.seconds(data) };
      default: {
        const lhs = DescribeTime.clock(data.lhs);
        const rhs = DescribeTime.clock(data.rhs);
        const at = DescribeTime.seconds(data.lhs);
        if (at === DescribeTime.seconds(data.rhs)) {
          // a range with equal ends is the point
          return { text: lhs.includes(":") ? lhs : `${lhs}–${Number(lhs) + 1}`, at };
        }
        return { text: `${lhs}–${rhs}`, at };
      }
    }
  }
}
