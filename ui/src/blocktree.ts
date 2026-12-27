import { BlockReader } from "./blockreader";
import { BlockType } from "./blocktype";
import { BlockWriter } from "./blockwriter";
import { EditBlock } from "./editblock";
import { EditComment } from "./editcomment";
import { EditGroup } from "./editgroup";
import { EditNode } from "./editnode";
import { EditOp } from "./editoperator";

/** which edge of a group an action works on */
export type BlockSide = "left" | "right";

/**
 * A schedule as blocks, and every edit the block editor makes to it. It has no DOM, so Node
 * can run it. Reading drops the layout of the text, and writing lays the whole schedule out again.
 */
export class BlockTree {
  readonly root: EditGroup;

  constructor(root: EditGroup = new EditGroup(false)) {
    this.root = root;
  }

  /** @throws Error when the text is not a schedule the editor can read */
  static parse(text: string): BlockTree {
    return new BlockTree(BlockReader.read(text));
  }

  /** the text of the tree. A block the library rejects is left out when `accepts` says so */
  write(accepts?: (text: string) => boolean): string {
    return new BlockWriter(accepts).write(this.root);
  }

  /** the group that holds a node, or null for the root */
  parentOf(node: EditNode, within: EditGroup = this.root): EditGroup | null {
    for (const item of within.items) {
      if (item === node) return within;
      if (item instanceof EditGroup) {
        const found = this.parentOf(node, item);
        if (found) return found;
      }
    }
    return null;
  }

  // ---- edits ----

  /** changes the operator between items[i] and items[i + 1] */
  setOp(group: EditGroup, i: number, op: EditOp): void {
    group.ops[i] = op;
  }

  /** turns NOT on a block or group on or off */
  toggleNot(node: EditNode): void {
    node.negated = !node.negated;
  }

  /** adds a comment above a block or group, after the ones it has */
  addComment(node: EditNode, text: string = ""): EditComment {
    const comment = new EditComment(text);
    node.comments.push(comment);
    return comment;
  }

  /** adds a comment at a spacer: above items[index], or at the end of the group after the last one */
  addCommentAt(group: EditGroup, index: number, text: string = ""): EditComment {
    if (index < group.items.length) return this.addComment(group.items[index], text);
    const comment = new EditComment(text);
    group.endComments.push(comment);
    return comment;
  }

  /** removes a comment from a block or group, or from the end of a group */
  removeComment(owner: EditNode, comment: EditComment): void {
    owner.comments = owner.comments.filter((c) => c !== comment);
    if (owner instanceof EditGroup) owner.endComments = owner.endComments.filter((c) => c !== comment);
  }

  /** adds a block before items[index], with the operator of the spacer it splits, or AND at an end */
  addBlock(group: EditGroup, index: number, type: BlockType): EditBlock {
    const block = new EditBlock(type);
    const n = group.items.length;
    if (n > 0 && index === 0) group.ops.unshift("AND");
    else if (n > 0 && index >= n) group.ops.push("AND");
    else if (n > 0) group.ops.splice(index, 0, group.ops[index - 1]);
    group.items.splice(index, 0, block);
    return block;
  }

  /** wraps items[i] and items[i + 1] in a new group */
  join(group: EditGroup, i: number): EditGroup {
    const inner = new EditGroup(true);
    const [first, second] = group.items.slice(i, i + 2);
    inner.items = [first, second];
    inner.ops = [group.ops[i]];
    group.items.splice(i, 2, inner);
    group.ops.splice(i, 1);
    return inner;
  }

  /** true when the operand next to the group on that side can move into it */
  canExpand(group: EditGroup, side: BlockSide): boolean {
    const parent = this.parentOf(group);
    if (!parent) return false;
    const at = parent.items.indexOf(group);
    return side === "left" ? at > 0 : at < parent.items.length - 1;
  }

  /** takes the next operand outside that side into the group. A neighboring group counts as one */
  expand(group: EditGroup, side: BlockSide): void {
    const parent = this.parentOf(group);
    if (!parent || !this.canExpand(group, side)) return;
    const at = parent.items.indexOf(group);
    if (side === "left") {
      const [operand] = parent.items.splice(at - 1, 1);
      const [op] = parent.ops.splice(at - 1, 1);
      group.items.unshift(operand);
      group.ops.unshift(op);
    } else {
      const [operand] = parent.items.splice(at + 1, 1);
      const [op] = parent.ops.splice(at, 1);
      group.items.push(operand);
      group.ops.push(op);
    }
    this.tidy(parent);
  }

  /** true when the outermost operand on that side can leave the group */
  canContract(group: EditGroup): boolean {
    return this.parentOf(group) !== null && group.items.length > 1;
  }

  /** pushes the outermost operand on that side out of the group */
  contract(group: EditGroup, side: BlockSide): void {
    const parent = this.parentOf(group);
    if (!parent || !this.canContract(group)) return;
    const at = parent.items.indexOf(group);
    if (side === "left") {
      const moved = group.items.shift()!;
      const op = group.ops.shift()!;
      parent.items.splice(at, 0, moved);
      parent.ops.splice(at, 0, op);
    } else {
      const moved = group.items.pop()!;
      const op = group.ops.pop()!;
      parent.items.splice(at + 1, 0, moved);
      parent.ops.splice(at, 0, op);
    }
    this.tidy(group);
  }

  /**
   * Removes a block, with one neighboring operator and the comments that belong to it. Removing a
   * group takes away its parentheses and NOT, and leaves what it holds in its place.
   */
  remove(node: EditNode): void {
    const parent = this.parentOf(node);
    if (!parent) return;
    if (node instanceof EditGroup && node.items.length) {
      this.ungroup(node, parent);
      return;
    }
    const at = parent.items.indexOf(node);
    parent.items.splice(at, 1);
    if (parent.ops.length) parent.ops.splice(at === 0 ? 0 : at - 1, 1);
    this.tidy(parent);
  }

  /** swaps a block or group with its neighbor. Each operator keeps its place */
  move(node: EditNode, delta: -1 | 1): void {
    const parent = this.parentOf(node);
    if (!parent) return;
    const at = parent.items.indexOf(node);
    const to = at + delta;
    if (to < 0 || to >= parent.items.length) return;
    [parent.items[at], parent.items[to]] = [parent.items[to], parent.items[at]];
  }

  // ---- repairs ----

  /** puts the operands of a group, and the operators between them, where the group was */
  private ungroup(group: EditGroup, parent: EditGroup): void {
    // one operand keeps the NOT, as it does when a group is left with one
    if (group.items.length === 1) {
      this.dissolve(group);
      return;
    }
    const at = parent.items.indexOf(group);
    group.items[0].comments.unshift(...group.comments);
    // comments at the end of the group stay ahead of what followed it
    const next = parent.items[at + 1];
    if (next) next.comments.unshift(...group.endComments);
    else parent.endComments.unshift(...group.endComments);
    parent.items.splice(at, 1, ...group.items);
    parent.ops.splice(at, 0, ...group.ops);
  }

  /** a group of parentheses left with one operand is dissolved, and one left with none is removed */
  private tidy(group: EditGroup): void {
    if (!group.paren) return;
    if (group.items.length === 0) this.remove(group);
    else if (group.items.length === 1) this.dissolve(group);
  }

  /** replaces a group by its only operand. The two NOTs combine: one on, one off, leaves one */
  private dissolve(group: EditGroup): void {
    const parent = this.parentOf(group);
    if (!parent) return;
    const only = group.items[0];
    only.negated = group.negated !== only.negated;
    only.comments = [...group.comments, ...only.comments];
    if (group.endComments.length) {
      if (only instanceof EditGroup) only.endComments.push(...group.endComments);
      else only.comments.push(...group.endComments);
    }
    parent.items[parent.items.indexOf(group)] = only;
  }
}
