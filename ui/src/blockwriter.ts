import { EditBlock } from "./editblock";
import { EditComment } from "./editcomment";
import { EditGroup } from "./editgroup";
import { EditNode } from "./editnode";

/**
 * Writes a tree as schedule text, laid out the way a SQL formatter lays out a query: every
 * operand on its own line, the operator at the start of its line, the contents of parentheses
 * indented, and comments on the lines above what they belong to. A block with nothing selected,
 * or that the library rejects, is left out with one neighboring operator; its comments stay.
 */
export class BlockWriter {
  private static readonly INDENT = "  ";
  private readonly accepts: (text: string) => boolean;

  /** @param accepts says whether the library takes the text of a block */
  constructor(accepts: (text: string) => boolean = () => true) {
    this.accepts = accepts;
  }

  /** the text of the tree. One with nothing to write is NONE */
  write(root: EditGroup): string {
    const lines = this.group(root) ?? [...this.commentLines(root.endComments), "NONE"];
    return lines.join("\n");
  }

  private commentLines(comments: EditComment[]): string[] {
    return comments.flatMap((comment) => comment.toLines());
  }

  /** the lines of a group, or null when it writes nothing */
  private group(group: EditGroup): string[] | null {
    const lines: string[] = [];
    let pending: EditComment[] = [];
    let wrote = false;
    group.items.forEach((item, i) => {
      const body = this.node(item);
      if (!body) {
        pending.push(...item.comments);
        return;
      }
      lines.push(...this.commentLines([...pending, ...item.comments]));
      pending = [];
      if (wrote) body[0] = group.ops[i - 1] + " " + body[0];
      lines.push(...body);
      wrote = true;
    });
    if (!wrote) return null;
    lines.push(...this.commentLines([...pending, ...group.endComments]));
    return lines;
  }

  /** the lines of one operand without its comments, or null when it is left out */
  private node(node: EditNode): string[] | null {
    const not = node.negated ? "NOT " : "";
    if (node instanceof EditBlock) {
      const text = node.toText();
      return text === null || !this.accepts(text) ? null : [not + text];
    }
    const inner = node as EditGroup;
    const lines = this.group(inner);
    if (!lines) return null;
    return inner.paren ? [not + "(", ...lines.map((line) => BlockWriter.INDENT + line), ")"] : lines;
  }
}
