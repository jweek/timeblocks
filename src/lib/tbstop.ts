import { TBProblem } from "./tbproblem";

/** carries a problem out of an expansion */
export class TBStop {
  constructor(readonly problem: TBProblem) {}
}
