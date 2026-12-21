import { NodeType } from "./nodetype";
import { TBNode } from "./tbnode";

export class LogicalNotNode extends TBNode {
  expression: TBNode;
  constructor(expression: TBNode) {
    super();
    this.expression = expression;
    this.type = NodeType.LOGICAL_NOT;
  }
}
