import { BlockType } from "./blocktype";

/** One piece of schedule text. Whitespace between tokens is not kept. */
export interface BlockToken {
  kind: "not" | "(" | ")" | "op" | "block" | "comment";
  /** the token as written */
  text: string;
  /** the type, for a block */
  type?: BlockType;
  /** what is inside the parentheses of a block */
  args?: string;
  /** for a comment: true when it follows code on the same line */
  trailing?: boolean;
}
