import { Source } from "./source";

export class Constant implements Source {
  constructor(readonly value: boolean) {}
  next(t: number, want: boolean): number {
    return this.value === want ? t : Infinity;
  }
}
