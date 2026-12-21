import { TBLog } from "./tblog";
import { Token } from "./token";
import { TokenType } from "./tokentype";

export class TBTokenValidator {
  tokens: Token[];
  current: number;

  constructor(tokens: Array<Token>) {
    this.tokens = tokens;
    this.current = 0;
  }

  static validate(tokens: Token[]): string | null {
    const validator = new TBTokenValidator(tokens);
    try {
      validator.validateExpression();
      if (!validator.isAtEnd()) {
        throw new Error(
          "Unexpected block or operator, an operator is missing before it"
        );
      }
      return null;
    } catch (error: any) {
      return error.message + validator.positionText();
    }
  }

  /**
   * position of the token that failed, or of the last one if the schedule ended early
   */
  private positionText(): string {
    const atEnd = this.isAtEnd();
    const token = this.tokens[atEnd ? this.tokens.length - 1 : this.current];
    if (!token) return "";
    const { row, colStart, colEnd } = token.tokenPos;
    return ` ${atEnd ? "after" : "at"} row:${row}, col:${colStart}-${colEnd}`;
  }

  validateExpression(): void {
    this.validateUnary();
    while (
      this.match(
        TokenType.LOGICAL_AND,
        TokenType.LOGICAL_OR,
        TokenType.ADD,
        TokenType.SUBTRACT
      )
    ) {
      this.validateUnary();
    }
  }

  validateUnary(): void {
    if (this.match(TokenType.LOGICAL_NOT)) {
      if (this.check(TokenType.LOGICAL_NOT)) {
        throw new Error("Invalid expression: consecutive NOT operators");
      }
      this.validateUnary();
    } else {
      this.validatePrimary();
    }
  }

  validatePrimary(): void {
    if (this.match(TokenType.OPEN_PAREN)) {
      this.validateExpression();
      this.consume(TokenType.CLOSE_PAREN, "Expect ')' after expression.");
    } else if (
      this.check(TokenType.BLOCK_ALL) ||
      this.check(TokenType.BLOCK_NONE)
    ) {
      this.advance(); // Advance past BLOCK_ALL or BLOCK_NONE since they are valid primaries on their own.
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
      this.validateBlock();
    } else if (this.check(TokenType.BLOCK_R)) {
      this.validateBlockR();
    } else if (this.check(TokenType.ADD) || this.check(TokenType.SUBTRACT)) {
      throw new Error(
        "Invalid expression: + and - go between two blocks. To negate a block, use NOT or !"
      );
    } else if (
      this.check(TokenType.LOGICAL_AND) ||
      this.check(TokenType.LOGICAL_OR)
    ) {
      throw new Error("Invalid expression: Missing block before operator");
    } else {
      if (IS_DEBUG) TBLog.debug("[tb] token:", this.peek());
      throw new Error("Invalid primary expression");
    }
  }

  validateBlock(): void {
    this.advance(); // Assume a valid block has been started.
    this.consume(TokenType.BLOCKARG_LIST, "Expect block args list");
  }

  validateBlockR(): void {
    this.advance(); // Assume a valid block R has been started.
    this.consume(TokenType.BLOCKARG_R, "Expect block r args");
  }

  match(...types: Array<TokenType>): boolean {
    for (let type of types) {
      if (this.check(type)) {
        this.advance();
        return true;
      }
    }
    return false;
  }

  consume(type: TokenType, message: string): Token {
    if (this.check(type)) return this.advance();
    throw new Error(message);
  }

  check(type: TokenType): boolean {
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
