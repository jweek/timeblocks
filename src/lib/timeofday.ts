import { Source } from "./source";
import { TBInterval } from "./tbinterval";

/** H, N and S blocks and any expression of only those. the same every day */
export class TimeOfDay implements Source {
  private changes: number[] = []; // seconds into the day where the value flips
  private first: boolean;

  constructor(readonly values: Uint8Array, readonly step: number) {
    this.first = values[0] === 1;
    for (let i = 1; i < values.length; i++) {
      if (values[i] !== values[i - 1]) this.changes.push(i * step);
    }
  }

  next(t: number, want: boolean): number {
    const day = Math.floor(t / TBInterval.DAY);
    const second = t - day * TBInterval.DAY;
    let low = 0;
    let high = this.changes.length;
    while (low < high) {
      const middle = (low + high) >> 1;
      if (this.changes[middle] <= second) low = middle + 1;
      else high = middle;
    }
    const value = low % 2 === 0 ? this.first : !this.first;
    if (value === want) return t;
    if (low < this.changes.length) return day * TBInterval.DAY + this.changes[low];
    if (!this.changes.length) return Infinity;
    // the next day starts over
    return this.first === want
      ? (day + 1) * TBInterval.DAY
      : (day + 1) * TBInterval.DAY + this.changes[0];
  }
}
