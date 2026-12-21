import { BlockToken } from "./blocktoken";
import { BlockTokenizer } from "./blocktokenizer";
import { EditBlock } from "./editblock";
import { EditComment } from "./editcomment";
import { EditGroup } from "./editgroup";
import { EditNode } from "./editnode";
import { EditOp } from "./editoperator";

/**
 * Reads schedule text into a tree. AND, OR, + and - are one level, read left to right, as in the
 * library. NOT and ! bind to the block or group that follows. Only parentheses make a group.
 * A comment goes above the operand it is next to: one that follows code on its line goes above
 * that code, any other above the operand after it. A comment after the last operand ends the group.
 */
export class BlockReader {
  private readonly tokens: BlockToken[];
  private position = 0;
  /** comments read before an operator, which go above the operand after it */
  private carried: EditComment[] = [];

  private constructor(tokens: BlockToken[]) {
    this.tokens = tokens;
  }

  /** @throws Error when the text is not a schedule the editor can read */
  static read(text: string): EditGroup {
    const reader = new BlockReader(BlockTokenizer.tokenize(text));
    const root = new EditGroup(false);
    if (reader.tokens.some((token) => token.kind !== "comment")) reader.expression(root);
    root.endComments.push(...reader.carried.splice(0), ...reader.takeComments());
    if (reader.position < reader.tokens.length) throw new Error("The block editor can't read the end of this schedule");
    return root;
  }

  private peek(): BlockToken | undefined {
    return this.tokens[this.position];
  }

  /** the next token that is not a comment, without taking anything */
  private peekCode(): BlockToken | undefined {
    for (let i = this.position; i < this.tokens.length; i++) {
      if (this.tokens[i].kind !== "comment") return this.tokens[i];
    }
    return undefined;
  }

  /** takes the comments at this place. With `onlyTrailing` it stops at one that starts a line */
  private takeComments(onlyTrailing: boolean = false): EditComment[] {
    const comments: EditComment[] = [];
    for (let token = this.peek(); token?.kind === "comment" && (!onlyTrailing || token.trailing); token = this.peek()) {
      comments.push(EditComment.fromSource(token.text));
      this.position++;
    }
    return comments;
  }

  /** fills a group with operands and the operators between them */
  private expression(group: EditGroup): void {
    group.items.push(this.unary());
    for (;;) {
      const next = this.peekCode();
      if (next?.kind !== "op") break;
      this.carried.push(...this.takeComments());
      this.position++;
      group.ops.push(next.text as EditOp);
      group.items.push(this.unary());
    }
    // the comments after the last operand belong to the end of the group
    if (this.peekCode()?.kind === ")") group.endComments.push(...this.carried.splice(0), ...this.takeComments());
  }

  private unary(): EditNode {
    const comments = [...this.carried.splice(0), ...this.takeComments()];
    let negated = false;
    while (this.peek()?.kind === "not") {
      negated = !negated;
      this.position++;
      comments.push(...this.takeComments());
    }
    const node = this.primary();
    node.negated = negated;
    node.comments = [...comments, ...node.comments, ...this.takeComments(true)];
    return node;
  }

  private primary(): EditNode {
    const token = this.peek();
    if (token?.kind === "(") {
      this.position++;
      const group = new EditGroup(true);
      this.expression(group);
      if (this.peek()?.kind !== ")") throw new Error("Expected )");
      this.position++;
      return group;
    }
    if (token?.kind === "block") {
      this.position++;
      return EditBlock.read(token.type!, token.args ?? "");
    }
    throw new Error("Expected a block");
  }
}
