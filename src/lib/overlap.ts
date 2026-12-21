import { Source } from "./source";
import { Periodic } from "./periodic";
import { Combine } from "./combine";
import { Modular } from "./modular";

/** one way two repeats can line up: a start in each, this far apart */
type Alignment = { base: number; low: number; high: number };

/**
 * Two repeats of fixed length at once. The starts of A and B are always a
 * multiple of g = Modular.gcd(every A, every B) apart, plus a fixed difference, so
 * whether they ever overlap, and when first, is worked out directly.
 */
export class Overlap implements Source {
  readonly never: boolean;
  private step: number; // the pattern of overlaps repeats after this long
  private alignments: Alignment[] = [];
  private fallback: Combine | null = null;

  constructor(readonly a: Periodic, readonly b: Periodic, repeats: Source[]) {
    const g = Modular.gcd(a.every, b.every);
    const pg = a.every / g;
    const qg = b.every / g;
    this.step = a.every * qg;
    const gap = b.origin - a.origin;
    // starts differ by delta, which must fall where the two spans touch
    const lowest = -(b.lasts - 1);
    const first = lowest + Modular.mod(Modular.mod(gap, g) - lowest, g);
    const count = first > a.lasts - 1 ? 0 : Math.floor((a.lasts - 1 - first) / g) + 1;
    this.never = count === 0;
    if (this.never) return;
    if (this.step > Modular.SAFE || count > 256) {
      // too big to solve exactly, or the overlaps are so dense that hopping finds one at once
      this.fallback = new Combine(true, repeats);
      return;
    }
    const inv = Modular.inverse(qg, pg);
    for (let n = 0; n < count; n++) {
      const delta = first + n * g;
      const r = (delta - gap) / g;
      // j * qg - i * pg = r, solved for the smallest j >= 0
      const j0 = pg === 1 ? 0 : Modular.mulMod(Modular.mod(r, pg), inv, pg);
      const i0 = (j0 * qg - r) / pg;
      // the k-th pair is i = i0 + s * qg, j = j0 + s * pg
      let low = -Infinity;
      let high = Infinity;
      if (a.first !== null) low = Math.max(low, Math.ceil((a.first - i0) / qg));
      if (a.last !== null) high = Math.min(high, Math.floor((a.last - i0) / qg));
      if (b.first !== null) low = Math.max(low, Math.ceil((b.first - j0) / pg));
      if (b.last !== null) high = Math.min(high, Math.floor((b.last - j0) / pg));
      if (low <= high) {
        this.alignments.push({
          base: a.origin + i0 * a.every + Math.max(0, delta),
          low,
          high,
        });
      }
    }
    if (!this.alignments.length) (this as { never: boolean }).never = true;
  }

  /** the end of the occurrence of p that holds t, or t if none does */
  private endOf(p: Periodic, t: number): number {
    const k = Math.floor((t - p.origin) / p.every);
    if ((p.first !== null && k < p.first) || (p.last !== null && k > p.last)) return t;
    const end = p.origin + k * p.every + p.lasts;
    return end > t ? end : t;
  }

  next(t: number, want: boolean, limit: number): number {
    if (this.fallback) return this.fallback.next(t, want, limit);
    if (this.never) return want ? Infinity : t;
    const endA = this.endOf(this.a, t);
    const endB = this.endOf(this.b, t);
    if (endA > t && endB > t) {
      // both are on now
      if (!want) return Math.min(endA, endB);
      return t;
    }
    if (!want) return t;
    let best = Infinity;
    for (const { base, low, high } of this.alignments) {
      const s = Math.max(low, Math.ceil((t - base) / this.step));
      if (s <= high) best = Math.min(best, base + s * this.step);
    }
    return best;
  }
}
