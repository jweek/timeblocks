import { TBError } from "./tberror";
import { TBTokenWriter } from "./tbtokenwriter";
import { TBLog } from "./tblog";
import { TBParser } from "./tbparser";
import { OperatorNode } from "./operatornode";
import { LogicalNotNode } from "./logicalnotnode";
import { BlockNode } from "./blocknode";
import { NodeType } from "./nodetype";
import { TBNode } from "./tbnode";
import { Token } from "./token";
import { TokenType } from "./tokentype";
import { TBInterval } from "./tbinterval";


class VisitorAsciiTree {
  indentLevel: number = 0;
  showData: boolean = true;

  constructor(showData: boolean = true) {
    this.showData = showData;
  }

  // Helper method to add the current indentation
  getIndentation(): string {
    return "  ".repeat(this.indentLevel);
  }

  // Visits the node based on its type
  visit(node: TBNode): string {
    if (node instanceof OperatorNode) {
      return this.visitOperatorNode(node);
    } else if (node instanceof LogicalNotNode) {
      return this.visitLogicalNotNode(node);
    } else if (node instanceof BlockNode) {
      return this.visitBlockNode(node);
    } else {
      throw new TBError("Unknown node type");
    }
  }

  visitOperatorNode(node: OperatorNode): string {
    this.indentLevel++; // Increase indentation for children
    const left = this.visit(node.left);
    const right = this.visit(node.right);
    this.indentLevel--; // Decrease back to current node's indentation level

    let operator;
    switch (node.operator) {
      case TokenType.LOGICAL_AND:
        operator = "AND";
        break;
      case TokenType.LOGICAL_OR:
        operator = "OR";
        break;
      case TokenType.ADD:
        operator = "+";
        break;
      case TokenType.SUBTRACT:
        operator = "-";
        break;
      default:
        throw new TBError("Unknown operator:" + node.operator);
    }
    let nodeInfo = "";
    if (this.showData && node.getUserDataSize() > 0) {
      let map = node.getUserDataMap();
      let mapStr = Array.from(map)
        .map(([key, value]) => `${key}: ${value}`)
        .join(", ");
      nodeInfo += ` [${mapStr}]`;
    }

    return `${this.getIndentation()}${operator}${nodeInfo}\n${left}\n${right}`;
  }

  visitLogicalNotNode(node: LogicalNotNode) {
    this.indentLevel++;
    const expression = this.visit(node.expression);
    this.indentLevel--;
    let nodeInfo = "";
    if (this.showData && node.getUserDataSize() > 0) {
      let map = node.getUserDataMap();
      let mapStr = Array.from(map)
        .map(([key, value]) => `${key}: ${value}`)
        .join(", ");
      nodeInfo += ` [${mapStr}]`;
    }
    return `${this.getIndentation()}NOT${nodeInfo}\n${expression}`;
  }

  visitBlockNode(node: BlockNode) {
    if (IS_DEBUG) TBLog.debug("[tb] visitBlockNode node:", node);
    let blockType = Token.getTypeString(node.token_type);
    blockType = blockType.replace("BLOCK_", "");
    let args;
    switch (blockType) {
      case "R":
        args = "(" + TBTokenWriter.rBlockArgsToString(node.data.value) + ")";
        break;
      case "ALL":
      case "NONE":
        args = "";
        break;
      default:
        args = "(" + TBTokenWriter.argArrToString(node.data.value) + ")";
    }
    let nodeInfo = "";
    if (this.showData && node.getUserDataSize() > 0) {
      let map = node.getUserDataMap();
      let mapStr = Array.from(map)
        .map(([key, value]) => `${key}: ${value}`)
        .join(", ");
      nodeInfo += ` [${mapStr}]`;
    }
    return `${this.getIndentation()}${blockType}${args}${nodeInfo}`;
  }
}

export { VisitorAsciiTree };
