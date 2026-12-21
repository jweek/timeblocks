import { Source } from "./source";
import { StepBudget } from "./stepbudget";

/** AND, or OR when isAnd is false */
export class Combine implements Source {
  constructor(readonly isAnd: boolean, readonly children: Source[]) {}

  next(t: number, want: boolean, limit: number): number {
    if (want !== this.isAnd) {
      // one child is enough: the earliest of them
      let best = Infinity;
      for (const child of this.children) {
        best = Math.min(best, child.next(t, want, Math.min(limit, best)));
        if (best === t) break;
      }
      return best;
    }
    // every child is needed: move forward until they all agree
    let at = t;
    let agreed = 0;
    for (let i = 0; agreed < this.children.length && at < limit; i++) {
      StepBudget.step();
      const found = this.children[i % this.children.length].next(at, want, limit);
      if (found > at) {
        at = found;
        agreed = 1;
      } else {
        agreed++;
      }
    }
    return at;
  }
}
