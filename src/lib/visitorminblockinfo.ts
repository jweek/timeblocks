import { TBError } from "./tberror";
import { TBNode } from "./tbnode";
import { BlockNode } from "./blocknode";
import { OperatorNode } from "./operatornode";
import { LogicalNotNode } from "./logicalnotnode";
import { TokenType } from "./tokentype";
import { Token } from "./token";


/**
 * visitor to append minBlockInfo to each node
 * minBlockInfo is the minimum block tokenType info from the child block nodes.
 * Used by visitorSchedule when processing tickIntervals larger than 
 * block tokens will allow with parity. For example, if processing M intervals
 * and the minBlockInterval is H, then the H block with some data will make positive
 * result. If the H block has a NOT or SUBTRACT operators, then the result will be negative.
 * Most of the time, the result should be positive. 
 */
class VisitorMinBlockInfo {
	tokenTypes: Set<number>;
	constructor() {
		this.tokenTypes = new Set();
	}

	visit(node: TBNode): TokenType[] {
		if (node instanceof LogicalNotNode) {
		  return this.visitLogicalNot(node);
		} else if (node instanceof BlockNode) {
		  return this.visitBlock(node);
		} else if (node instanceof OperatorNode) {
		  return this.visitOperator(node);
		} else {
		  throw new TBError("Unknown node type: " + node.constructor.name);
		}
	  }

	visitOperator(node: OperatorNode): TokenType[] {
		// Collect tokenTypes from left and right children
		let leftTokenTypes = this.visit(node.left);
		let rightTokenTypes = this.visit(node.right);
		
		if (node.operator === TokenType.SUBTRACT) {
			//add info for the rhs block
			node.setUserData("minBlockInfo", Token.getTokenTypeInfo(this.getMinBlockTokenType(rightTokenTypes)));
		}
		let collectedTokenTypes = [...new Set([...leftTokenTypes, ...rightTokenTypes])];
		

		return [...collectedTokenTypes, node.operator];
	}

	visitLogicalNot(node: LogicalNotNode): TokenType[] {
		// Collect tokenTypes from the expression
		let expressionTokenTypes = this.visit(node.expression);
		let childTokenTypes = [...expressionTokenTypes];
		node.setUserData("minBlockInfo", Token.getTokenTypeInfo(this.getMinBlockTokenType(childTokenTypes)));
		return childTokenTypes; // No specific token type to add since LogicalNotNode doesn't have one
	}

	visitBlock(node: BlockNode): TokenType[] {
		// end of recursion
		return [node.token_type];
	}

    getMinBlockTokenType(tokenTypes: TokenType[]): TokenType {
        let minTokenType: TokenType = TokenType.BLOCK_M;
        
        tokenTypes.forEach(tokenType => {
            if (tokenType >= TokenType.BLOCK_S && tokenType < minTokenType) {
                minTokenType = tokenType;
            }
        });

        return minTokenType;
    }

}

export { VisitorMinBlockInfo };
