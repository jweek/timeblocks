import { Token } from "./token";
import { TokenType } from "./tokentype";
import { TokenData } from "./tokendata";
import { TokenDataTokenArray } from "./tokendatatokenarray";
import { TokenDataBlockArgR } from "./tokendatablockargr";
import { OperatorNode } from "./operatornode";
import { LogicalNotNode } from "./logicalnotnode";
import { BlockNode } from "./blocknode";
import { TBNode } from "./tbnode";

/**
 * Parses a token array into a Abstract Syntax Tree (AST)
 */
export class TBParser {
  tokens: Array<Token>;
  current: number;

  constructor(tokens: Array<Token>) {
    if (!Array.isArray(tokens)) {
      throw new Error("Invalid tokens array");
    }
    this.tokens = tokens;
    this.current = 0;
  }

  static getTree(tokens: Array<Token>): TBNode {
    const parser = new TBParser(tokens);
    return parser.parse();
  }

  parse(): TBNode {
    return this.expression();
  }

  /**
   * AND, OR, + and - are one level, read left to right
   */
  expression(): TBNode {
    let expr = this.unary();

    while (
      this.match(
        TokenType.LOGICAL_AND,
        TokenType.LOGICAL_OR,
        TokenType.ADD,
        TokenType.SUBTRACT
      )
    ) {
      const operator = this.previous();
      const right = this.unary();
      expr = new OperatorNode(expr, operator.type, right);
    }

    return expr;
  }

  unary(): TBNode {
    if (this.match(TokenType.LOGICAL_NOT)) {
      const operator = this.previous();
      const right = this.unary();
      return new LogicalNotNode(right);
    } else {
      return this.primary();
    }
  }

  primary(): TBNode {
    if (this.match(TokenType.OPEN_PAREN)) {
      const expr = this.expression();
      this.consume(TokenType.CLOSE_PAREN, "Expect ')' after expression.");
      return expr;
    } else if (
      this.check(TokenType.BLOCK_ALL) ||
      this.check(TokenType.BLOCK_NONE)
    ) {
      const token = this.advance();
      return new BlockNode(token.type, token.data.value);
    } else if (
      this.check(TokenType.BLOCK_Y) ||
      this.check(TokenType.BLOCK_DW) ||
      this.check(TokenType.BLOCK_DM) ||
      this.check(TokenType.BLOCK_RDM) ||
      this.check(TokenType.BLOCK_M) ||
      this.check(TokenType.BLOCK_H) ||
      this.check(TokenType.BLOCK_N) ||
      this.check(TokenType.BLOCK_S)
    ) {
      return this.block();
    } else if (this.check(TokenType.BLOCK_R)) {
      return this.blockR();
    } else {
      throw new Error("Invalid expression");
    }
  }

  block(): TBNode {
    const token = this.advance();
    //assume block args are a list of tokens
    const listToken = this.consume(
      TokenType.BLOCKARG_LIST,
      "Expect block args list"
    );
    return new BlockNode(
      token.type,
      new TokenDataTokenArray(listToken.data.value)
    );
  }

  blockArgs(): Array<Token> {
    const args = [];
    if (this.check(TokenType.BLOCKARG_LIST)) {
      args.push(...this.advance().data.value);
    }
    return args;
  }

  blockR(): TBNode {
    const token = this.advance();
    const argsToken = this.consume(TokenType.BLOCKARG_R, "Expect block r args");
    const args = this.check(TokenType.BLOCKARG_R) ? this.blockArgs() : null;
    return new BlockNode(
      token.type,
      new TokenDataBlockArgR(argsToken.data.value)
    );
  }

  match(...types: Array<number>) {
    for (let type of types) {
      if (this.check(type)) {
        this.advance();
        return true;
      }
    }
    return false;
  }

  consume(type: number, message: string): Token {
    if (this.check(type)) return this.advance();
    throw new Error(message);
  }

  check(type: number): boolean {
    if (this.isAtEnd()) return false;
    return this.peek().type === type;
  }

  advance(): Token {
    if (!this.isAtEnd()) this.current++;
    return this.previous();
  }

  isAtEnd(): boolean {
    return this.current >= this.tokens.length;
  }

  peek(): Token {
    return this.tokens[this.current];
  }

  previous(): Token {
    return this.tokens[this.current - 1];
  }
}
