import { NodeType } from "./nodetype";
import { TBNode } from "./tbnode";

export class OperatorNode extends TBNode {
  left: TBNode;
  operator: number;
  right: TBNode;
  type: number;
  constructor(left: TBNode, operator: number, right: TBNode) {
    super();
    this.left = left;
    this.operator = operator;
    this.right = right;
    this.type = NodeType.OPERATOR;
  }
}
