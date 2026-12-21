import { TBInterval } from "./tbinterval";
import { Modular } from "./modular";
import { Source } from "./source";
import { Repeat } from "./repeat";
import { Repeating } from "./repeating";
import { TimeOfDay } from "./timeofday";
import { Not } from "./not";

/**
 * A set of moments that repeats exactly: on during the windows of every period,
 * counted from the epoch. Windows are sorted, apart and inside one period
 */
export class Pattern {
  static readonly MAX_WINDOWS = 100000;

  constructor(
    readonly period: number,
    readonly windows: { start: number; length: number }[]
  ) {}

  /** sorts, splits at the end of the period and joins windows that touch */
  static make(period: number, raw: { start: number; length: number }[]): Pattern {
    const parts: { start: number; length: number }[] = [];
    for (const { start, length } of raw) {
      if (start + length > period) {
        parts.push({ start, length: period - start });
        parts.push({ start: 0, length: start + length - period });
      } else parts.push({ start, length });
    }
    parts.sort((x, y) => x.start - y.start);
    const windows: { start: number; length: number }[] = [];
    for (const part of parts) {
      const last = windows[windows.length - 1];
      if (last && part.start <= last.start + last.length) {
        last.length = Math.max(last.length, part.start + part.length - last.start);
      } else windows.push({ ...part });
    }
    return new Pattern(period, windows);
  }

  /** the pattern a source repeats as, if it has one */
  static of(source: Source): Pattern | null {
    if (source instanceof Repeat) return source.pattern();
    if (source instanceof Repeating) return source.pattern;
    if (source instanceof TimeOfDay) {
      const raw: { start: number; length: number }[] = [];
      for (let i = 0; i < source.values.length; i++) {
        if (!source.values[i]) continue;
        const last = raw[raw.length - 1];
        if (last && last.start + last.length === i * source.step) last.length += source.step;
        else raw.push({ start: i * source.step, length: source.step });
      }
      return Pattern.make(TBInterval.DAY, raw);
    }
    if (source instanceof Not) {
      const inner = Pattern.of(source.child);
      return inner && inner.complement();
    }
    return null;
  }

  /** on at every moment */
  isFull(): boolean {
    return this.windows.length === 1 && this.windows[0].length >= this.period;
  }

  /** the moments this pattern is off */
  complement(): Pattern {
    const windows: { start: number; length: number }[] = [];
    let at = 0;
    for (const w of this.windows) {
      if (w.start > at) windows.push({ start: at, length: w.start - at });
      at = w.start + w.length;
    }
    if (at < this.period) windows.push({ start: at, length: this.period - at });
    return new Pattern(this.period, windows);
  }

  /**
   * where windows repeating from s1 every p1 for l1 meet windows repeating from
   * s2 every p2 for l2: one window per way they can line up, inside one period
   * of length lcm. null if there are too many to list
   */
  static align(
    s1: number, p1: number, l1: number,
    s2: number, p2: number, l2: number,
    lcm: number, cap: number
  ): { start: number; length: number }[] | null {
    const g = Modular.gcd(p1, p2);
    const pg = p1 / g;
    const qg = p2 / g;
    const gap = s2 - s1;
    const lowest = -(l2 - 1);
    const first = lowest + Modular.mod(Modular.mod(gap, g) - lowest, g);
    if (first > l1 - 1) return [];
    const count = Math.floor((l1 - 1 - first) / g) + 1;
    if (count > cap) return null;
    const inv = Modular.inverse(qg, pg);
    const out: { start: number; length: number }[] = [];
    for (let n = 0; n < count; n++) {
      const delta = first + n * g;
      const r = (delta - gap) / g;
      // j * qg - i * pg = r, solved for the smallest j >= 0
      const j0 = pg === 1 ? 0 : Modular.mulMod(Modular.mod(r, pg), inv, pg);
      const i0 = (j0 * qg - r) / pg;
      out.push({
        start: Modular.mod(s1 + i0 * p1 + Math.max(0, delta), lcm),
        length: Math.min(l1, delta + l2) - Math.max(0, delta),
      });
    }
    return out;
  }

  /** the moments both patterns are on, or null if that is too big to work out */
  intersect(other: Pattern): Pattern | null {
    if (!this.windows.length || !other.windows.length) return new Pattern(this.period, []);
    if (this.isFull()) return other;
    if (other.isFull()) return this;
    const lcm = (this.period / Modular.gcd(this.period, other.period)) * other.period;
    if (lcm > Modular.SAFE || this.windows.length * other.windows.length > 400000) return null;
    let raw: { start: number; length: number }[] = [];
    for (const x of this.windows) {
      for (const y of other.windows) {
        const found = Pattern.align(
          x.start, this.period, x.length, y.start, other.period, y.length,
          lcm, Pattern.MAX_WINDOWS
        );
        if (!found) return null;
        raw = raw.concat(found);
        if (raw.length > Pattern.MAX_WINDOWS) return null;
      }
    }
    return Pattern.make(lcm, raw);
  }

  /** the moments either pattern is on, or null if that is too big to list */
  union(other: Pattern): Pattern | null {
    const lcm = (this.period / Modular.gcd(this.period, other.period)) * other.period;
    if (lcm > Modular.SAFE) return null;
    const copies = lcm / this.period;
    const others = lcm / other.period;
    if (this.windows.length * copies + other.windows.length * others > Pattern.MAX_WINDOWS) return null;
    const raw: { start: number; length: number }[] = [];
    for (let c = 0; c < copies; c++) {
      for (const w of this.windows) raw.push({ start: w.start + c * this.period, length: w.length });
    }
    for (let c = 0; c < others; c++) {
      for (const w of other.windows) raw.push({ start: w.start + c * other.period, length: w.length });
    }
    return Pattern.make(lcm, raw);
  }
}
