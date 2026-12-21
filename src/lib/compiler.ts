import { Source } from "./source";
import { Days } from "./days";
import { TimeOfDay } from "./timeofday";
import { Constant } from "./constant";
import { Not } from "./not";
import { Combine } from "./combine";
import { Repeat } from "./repeat";
import { Overlap } from "./overlap";
import { Repeating } from "./repeating";
import { Pattern } from "./pattern";
import { TBInterval } from "./tbinterval";
import { TokenType } from "./tokentype";
import { TBNode } from "./tbnode";
import { BlockNode } from "./blocknode";
import { OperatorNode } from "./operatornode";
import { LogicalNotNode } from "./logicalnotnode";
import { TBBlockBits } from "./tbblockbits";
import { TBError } from "./tberror";

/** Builds the sources from a tree. */
export class Compiler {
  
  static timeOfDay(
    step: number,
    test: (second: number) => boolean
  ): TimeOfDay {
    const values = new Uint8Array(TBInterval.DAY / step);
    for (let i = 0; i < values.length; i++) values[i] = test(i * step) ? 1 : 0;
    return new TimeOfDay(values, step);
  }
  static invert(source: Source): Source {
    if (source instanceof Constant) return new Constant(!source.value);
    if (source instanceof Days) return new Days((day) => !source.test(day));
    if (source instanceof TimeOfDay) {
      return new TimeOfDay(
        source.values.map((v) => 1 - v),
        source.step
      );
    }
    return new Not(source);
  }
  /** joins sources, merging those that are all about days or all about times */
  static combine(isAnd: boolean, sources: Source[]): Source {
    const flat: Source[] = [];
    for (const source of sources) {
      if (source instanceof Combine && source.isAnd === isAnd) {
        flat.push(...source.children);
      } else if (source instanceof Constant) {
        // ALL in an AND and NONE in an OR change nothing, the others decide it
        if (source.value !== isAnd) return source;
      } else {
        flat.push(source);
      }
    }
  
    // blocks of times of day are one table, so they are joined before anything else
    const early = flat.filter((s): s is TimeOfDay => s instanceof TimeOfDay);
    if (early.length > 1) {
      const step = Math.min(...early.map((t) => t.step));
      const on = (t: TimeOfDay, second: number) => t.values[(second / t.step) | 0] === 1;
      const merged = Compiler.timeOfDay(step, (second) =>
        isAnd ? early.every((t) => on(t, second)) : early.some((t) => on(t, second))
      );
      for (const source of early) flat.splice(flat.indexOf(source), 1);
      flat.push(merged);
    }
  
    if (!isAnd) {
      // repeating parts, any of which will do, are worked out together
      let combined: Pattern | null = null;
      const used: Source[] = [];
      for (const source of flat) {
        const pattern = Pattern.of(source);
        if (!pattern) continue;
        const joined: Pattern | null = combined ? combined.union(pattern) : pattern;
        if (joined) {
          combined = joined;
          used.push(source);
        }
      }
      if (combined && used.length >= 2) {
        for (const source of used) flat.splice(flat.indexOf(source), 1);
        if (combined.isFull()) return new Constant(true);
        flat.push(new Repeating(combined));
      }
    }
  
    if (isAnd) {
      // repeating parts that are all required are worked out together
      let combined: Pattern | null = null;
      const used: Source[] = [];
      for (const source of flat) {
        const pattern = Pattern.of(source);
        if (!pattern) continue;
        const joined: Pattern | null = combined ? combined.intersect(pattern) : pattern;
        if (joined) {
          combined = joined;
          used.push(source);
        }
      }
      if (combined && used.length >= 2) {
        for (const source of used) flat.splice(flat.indexOf(source), 1);
        if (!combined.windows.length) return new Constant(false);
        if (!combined.isFull()) flat.push(new Repeating(combined));
      }
  
      // a repeating part with a group of alternatives: A AND (B OR C) is (A AND B) OR (A AND C).
      // the parts that never meet A then drop out, instead of being searched for
      const group = flat.find((s) => s instanceof Combine && !s.isAnd) as Combine | undefined;
      const base = flat.find((s) => s instanceof Repeating) ??
        (used.length === 1 ? used[0] : undefined);
      if (group && base && group.children.some((c) => Pattern.of(c) !== null)) {
        flat.splice(flat.indexOf(group), 1);
        flat.splice(flat.indexOf(base), 1);
        return Compiler.combine(true, [
          ...flat,
          Compiler.combine(false, group.children.map((c) => Compiler.combine(true, [base, c]))),
        ]);
      }
  
      const repeats = flat.filter(
        (s): s is Repeat => s instanceof Repeat && s.periodic() !== null
      );
      if (repeats.length >= 2) {
        const [first, second] = repeats;
        const overlap = new Overlap(first.periodic()!, second.periodic()!, [first, second]);
        if (overlap.never) return new Constant(false);
        flat.splice(flat.indexOf(second), 1);
        flat[flat.indexOf(first)] = overlap;
      }
    }
  
    const days = flat.filter((s): s is Days => s instanceof Days);
    const times = flat.filter((s): s is TimeOfDay => s instanceof TimeOfDay);
    const rest = flat.filter(
      (s) => !(s instanceof Days) && !(s instanceof TimeOfDay)
    );
    if (days.length) {
      rest.push(
        days.length === 1
          ? days[0]
          : new Days((day) =>
              isAnd
                ? days.every((d) => d.test(day))
                : days.some((d) => d.test(day))
            )
      );
    }
    if (times.length === 1) rest.push(times[0]);
    else if (times.length) {
      const step = Math.min(...times.map((t) => t.step));
      rest.push(
        Compiler.timeOfDay(step, (second) => {
          const on = (t: TimeOfDay) => t.values[(second / t.step) | 0] === 1;
          return isAnd ? times.every(on) : times.some(on);
        })
      );
    }
  
    if (!rest.length) return new Constant(isAnd);
    return rest.length === 1 ? rest[0] : new Combine(isAnd, rest);
  }
  /** the length of the month of a day, by the Gregorian calendar */
  private static daysInMonth(day: Date): number {
    // setUTCFullYear, because Date.UTC reads years 0 to 99 as 1900 to 1999
    const end = new Date(0);
    end.setUTCFullYear(day.getUTCFullYear(), day.getUTCMonth() + 1, 0);
    return end.getUTCDate();
  }

  static compileBlock(node: BlockNode): Source {
    const type = node.token_type;
    if (type === TokenType.BLOCK_ALL) return new Constant(true);
    if (type === TokenType.BLOCK_NONE) return new Constant(false);
    if (type === TokenType.BLOCK_R) {
      const repeat = new Repeat(node.data.value);
      return repeat.isAlways() ? new Constant(true) : repeat;
    }
  
    if (type === TokenType.BLOCK_Y) {
      const ranges: [number, number][] = node.data.value.map((arg: any) => {
        if (arg.type === TokenType.BLOCKARG_INT) {
          return [Number(arg.data.value), Number(arg.data.value)];
        }
        return [Number(arg.data.value.lhs), Number(arg.data.value.rhs)];
      });
      return new Days((day) => {
        const year = day.getUTCFullYear();
        // a range that runs backwards wraps around
        return ranges.some(([from, to]) =>
          from <= to ? year >= from && year <= to : year >= from || year <= to
        );
      });
    }
  
    const bits = new TBBlockBits().getBlock(type, node.data.value);
    switch (type) {
      case TokenType.BLOCK_M:
        return new Days((day) => bits.get(day.getUTCMonth()));
      case TokenType.BLOCK_DM:
        return new Days((day) => bits.get(day.getUTCDate() - 1));
      case TokenType.BLOCK_RDM:
        // 1 is the last day of the month
        return new Days((day) => bits.get(Compiler.daysInMonth(day) - day.getUTCDate()));
      case TokenType.BLOCK_DW:
        // bit 0 is Monday. getUTCDay() counts from Sunday
        return new Days((day) => bits.get((day.getUTCDay() + 6) % 7));
      case TokenType.BLOCK_H:
        return Compiler.timeOfDay(3600, (second) => bits.get((second / 3600) | 0));
      case TokenType.BLOCK_N:
        return Compiler.timeOfDay(60, (second) => bits.get(((second / 60) | 0) % 60));
      case TokenType.BLOCK_S:
        return Compiler.timeOfDay(1, (second) => bits.get(second % 60));
      default:
        throw new TBError("Unknown block type: " + type);
    }
  }
  /** the whole tree as one source */
  static compile(node: TBNode): Source {
    if (node instanceof BlockNode) return Compiler.compileBlock(node);
    if (node instanceof LogicalNotNode) return Compiler.invert(Compiler.compile(node.expression));
    if (node instanceof OperatorNode) {
      const left = Compiler.compile(node.left);
      const right = Compiler.compile(node.right);
      switch (node.operator) {
        case TokenType.ADD:
        case TokenType.LOGICAL_OR:
          return Compiler.combine(false, [left, right]);
        case TokenType.LOGICAL_AND:
          return Compiler.combine(true, [left, right]);
        case TokenType.SUBTRACT:
          return Compiler.combine(true, [left, Compiler.invert(right)]);
        default:
          throw new TBError("Unknown operator type: " + node.operator);
      }
    }
    throw new TBError("Unknown node type: " + node.constructor.name);
  }
}
