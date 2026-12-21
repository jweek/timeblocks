import { TBError } from "./tberror";

/** thrown when a query is over a limit: too many steps, or too many ticks */
export class TBLimitError extends TBError {
  constructor(message: string, readonly limit: number) {
    super(message);
    this.name = "TBLimitError";
  }
}
