import { TBLimitError } from "./tblimiterror";

/**
 * The steps a query may take before it fails with a TBLimitError. Evaluation is synchronous, so one
 * budget is shared by every source while a query runs.
 */
export class StepBudget {
  /** starts a query with this many steps. Infinity means no limit */
  static readonly start: (allowed: number) => void;
  /** ends the query */
  static readonly end: () => void;
  /** takes one step. Throws if the budget is spent */
  static readonly step: () => void;

  // the count lives in a closure, which the optimizer treats as a constant slot. This is called in
  // the evaluator's loops, so a plain static field is measurably slower
  static {
    let left = Infinity;
    let allowed = Infinity;
    (StepBudget as { start: (n: number) => void }).start = (n) => {
      allowed = left = n;
    };
    (StepBudget as { end: () => void }).end = () => {
      left = allowed = Infinity;
    };
    (StepBudget as { step: () => void }).step = () => {
      if (--left < 0)
        throw new TBLimitError(
          `Schedule is too complex for this range: it needed more than ${allowed} steps. ` +
            `R blocks that never overlap are a common cause.`,
          allowed
        );
    };
  }
}
