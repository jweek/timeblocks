import { Source } from "./source";

export class Not implements Source {
  constructor(readonly child: Source) {}
  next(t: number, want: boolean, limit: number): number {
    return this.child.next(t, !want, limit);
  }
}
