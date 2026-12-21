import { Token } from "./token";
import { TokenType } from "./tokentype";
import { TBDateLabels } from "./tbdatelabels";
import { TBError } from "./tberror";
import { DescribeBlock } from "./describeblock";
import { DescribeDesc } from "./describedesc";

/** Writes a short description of a schedule from its tokens as written. */
export class TBDescriber {
  private readonly tokens: Token[];
  private readonly labels: TBDateLabels;
  private at = 0;

  private constructor(tokens: Token[], labels: TBDateLabels) {
    this.tokens = tokens;
    this.labels = labels;
  }

  /** the description of tokens that keep T and D blocks as written */
  static describe(tokens: Token[], labels: TBDateLabels): string {
    const describer = new TBDescriber(tokens, labels);
    const result = describer.expression();
    if (describer.at < tokens.length) throw new TBError("unexpected token");
    return result.text;
  }

  /** the schedule text without comments and with its whitespace collapsed */
  static plain(schedule: string): string {
    return schedule.replace(/\/\*[\s\S]*?\*\//g, " ").replace(/\/\/.*$/gm, " ").replace(/\s+/g, " ").trim();
  }

  private peek(): Token | undefined {
    return this.tokens[this.at];
  }

  /** operands joined by AND, OR, + and -, one level, left to right */
  private expression(): DescribeDesc {
    let acc = this.operand().desc;
    for (let token = this.peek(); token; token = this.peek()) {
      const type = token.type;
      if (type !== TokenType.LOGICAL_AND && type !== TokenType.LOGICAL_OR && type !== TokenType.ADD && type !== TokenType.SUBTRACT) break;
      this.at++;
      const right = this.operand();
      if (type === TokenType.SUBTRACT) acc = acc.except(right.desc);
      else if (type === TokenType.LOGICAL_AND) acc = right.negated ? acc.except(right.negated) : acc.and(right.desc);
      else acc = acc.or(right.desc);
    }
    return acc;
  }

  /** a block, a group, or NOT and one of them. `negated` is what a NOT was put before */
  private operand(): { desc: DescribeDesc; negated: DescribeDesc | null } {
    const token = this.peek();
    if (!token) throw new TBError("schedule ended early");
    this.at++;
    if (token.type === TokenType.LOGICAL_NOT) {
      const inner = this.operand().desc;
      return { desc: inner.not(), negated: inner };
    }
    if (token.type === TokenType.OPEN_PAREN) {
      const inner = this.expression();
      if (this.peek()?.type !== TokenType.CLOSE_PAREN) throw new TBError("missing )");
      this.at++;
      return { desc: inner, negated: null };
    }
    if (token.type === TokenType.BLOCK_ALL || token.type === TokenType.BLOCK_NONE) {
      return { desc: DescribeBlock.of(token.type, null, this.labels), negated: null };
    }
    const args = this.peek();
    if (!args) throw new TBError("a block has no arguments");
    this.at++;
    return { desc: DescribeBlock.of(token.type, args.data.value, this.labels), negated: null };
  }
}
