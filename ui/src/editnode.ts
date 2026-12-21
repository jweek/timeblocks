import { EditComment } from "./editcomment";

/** Something that is an operand: a block or a group. */
export abstract class EditNode {
  /** true when NOT is in front of it */
  negated: boolean = false;
  /** the comments written directly above it, first to last */
  comments: EditComment[] = [];
}
