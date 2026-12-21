import { EditComment } from "./editcomment";
import { EditNode } from "./editnode";
import { EditOp } from "./editoperator";

/**
 * A row of operands with an operator between each pair, read left to right. A group made by
 * parentheses is written in them. The root has none and holds the whole schedule.
 */
export class EditGroup extends EditNode {
  /** the operands. ops[i] sits between items[i] and items[i + 1] */
  items: EditNode[] = [];
  ops: EditOp[] = [];
  /** true for a group written in parentheses */
  readonly paren: boolean;
  /** the comments after the last operand */
  endComments: EditComment[] = [];

  constructor(paren: boolean) {
    super();
    this.paren = paren;
  }
}
