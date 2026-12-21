import { Source } from "./source";
import { Modular } from "./modular";
import { Pattern } from "./pattern";

/** a pattern as a source */
export class Repeating implements Source {
  constructor(readonly pattern: Pattern) {}

  next(t: number, want: boolean): number {
    const { period, windows } = this.pattern;
    const phase = Modular.mod(t, period);
    const base = t - phase;
    let low = 0;
    let high = windows.length;
    while (low < high) {
      const middle = (low + high) >> 1;
      if (windows[middle].start <= phase) low = middle + 1;
      else high = middle;
    }
    const idx = low - 1;
    const inside = idx >= 0 && phase < windows[idx].start + windows[idx].length;
    if (inside === want) return t;
    if (want) {
      return idx + 1 < windows.length
        ? base + windows[idx + 1].start
        : base + period + windows[0].start;
    }
    const end = windows[idx].start + windows[idx].length;
    // a window that ends with the period runs into one that starts it
    if (end >= period && windows[0].start === 0 && idx !== 0) {
      return base + period + windows[0].length;
    }
    return base + end;
  }
}
