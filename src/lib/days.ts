import { Source } from "./source";
import { StepBudget } from "./stepbudget";
import { TBInterval } from "./tbinterval";

type Predicate = (day: Date) => boolean;

/** M, DM, DW and Y blocks and any expression of only those */
export class Days implements Source {
  private lastDay = NaN;
  private lastValue = false;

  constructor(readonly test: Predicate) {}

  private on(day: number): boolean {
    if (day !== this.lastDay) {
      this.lastDay = day;
      this.lastValue = this.test(new Date(day * TBInterval.DAY * 1000));
    }
    return this.lastValue;
  }

  next(t: number, want: boolean, limit: number): number {
    let day = Math.floor(t / TBInterval.DAY);
    if (this.on(day) === want) return t;
    for (day++; day * TBInterval.DAY < limit; day++) {
      StepBudget.step();
      if (this.on(day) === want) return day * TBInterval.DAY;
    }
    return Infinity;
  }
}
