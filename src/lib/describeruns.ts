import { Token } from "./token";
import { TokenType } from "./tokentype";

/** Values written as runs: 3 or more in a row are `a–b`, fewer are listed. */
export class DescribeRuns {
  /**
   * the values of a block's arguments, sorted, without repeats
   * @param args the argument tokens, points and ranges
   * @param min the least value, when a range may wrap
   * @param max the greatest value, when a range may wrap
   * @param inclusive whether a range includes its end. A time range does not
   */
  static expand(args: Token[], min: number | undefined, max: number | undefined, inclusive: boolean): number[] {
    const found = new Set<number>();
    for (const arg of args) {
      const data = arg.data.value;
      if (arg.type === TokenType.BLOCKARG_INT) {
        found.add(Number(data));
        continue;
      }
      const lhs = Number(data.lhs);
      const rhs = Number(data.rhs);
      if (lhs === rhs) {
        found.add(lhs);
      } else if (lhs < rhs) {
        for (let v = lhs; inclusive ? v <= rhs : v < rhs; v++) found.add(v);
      } else if (min !== undefined && max !== undefined) {
        for (let v = lhs; v <= max; v++) found.add(v);
        for (let v = min; inclusive ? v <= rhs : v < rhs; v++) found.add(v);
      }
    }
    return [...found].sort((a, b) => a - b);
  }

  /** the runs of sorted values. With a wrap, a run that ends at `max` joins one that starts at `min` */
  static runs(values: number[], min?: number, max?: number): number[][] {
    const runs: number[][] = [];
    for (const v of values) {
      const last = runs[runs.length - 1];
      if (last && last[last.length - 1] === v - 1) last.push(v);
      else runs.push([v]);
    }
    if (runs.length > 1 && min !== undefined && max !== undefined) {
      const first = runs[0];
      const last = runs[runs.length - 1];
      if (first[0] === min && last[last.length - 1] === max) {
        runs.shift();
        runs[runs.length - 1] = last.concat(first);
      }
    }
    return runs;
  }

  /** the values as text, such as `Mon–Fri` or `Mon, Wed` */
  static format(values: number[], name: (n: number) => string, min?: number, max?: number): string {
    const out: string[] = [];
    for (const run of DescribeRuns.runs(values, min, max)) {
      if (run.length >= 3) out.push(name(run[0]) + "–" + name(run[run.length - 1]));
      else run.forEach((v) => out.push(name(v)));
    }
    return out.join(", ");
  }
}
