import { TBError } from "./tberror";
import { TBTextPosition } from "./tbtextposition";

/** thrown for schedule text that is not valid. the message ends with the position */
export class TBParseError extends TBError {
  readonly row: number;
  readonly colStart: number;
  readonly colEnd: number;

  constructor(message: string, position: TBTextPosition) {
    super(message);
    this.name = "TBParseError";
    this.row = position.row;
    this.colStart = position.colStart;
    this.colEnd = position.colEnd;
  }

  /**
   * makes a TBParseError from an error whose message ends with "row:1, col:3-5"
   * or "row:1, col:3". a message without a position gets the fallback instead
   */
  static fromError(error: unknown, fallback: TBTextPosition): TBParseError {
    if (error instanceof TBParseError) return error;
    const message = error instanceof Error ? error.message : String(error);
    const found = [...message.matchAll(/row:(\d+), col:(\d+)(?:-(\d+))?/g)].pop();
    if (!found) return new TBParseError(message, fallback);
    const colStart = Number(found[2]);
    return new TBParseError(message, {
      row: Number(found[1]),
      colStart,
      colEnd: found[3] === undefined ? colStart : Number(found[3]),
    });
  }
}
