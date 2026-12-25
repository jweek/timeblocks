import { BlockToken } from "./blocktoken";
import { BlockType } from "./blocktype";

/** Cuts schedule text into tokens, comments included. */
export class BlockTokenizer {
  private static readonly PATTERNS: [RegExp, (m: RegExpMatchArray) => Partial<BlockToken>][] = [
    [/^\/\/[^\n]*/, () => ({ kind: "comment" })],
    [/^\/\*[\s\S]*?\*\//, () => ({ kind: "comment" })],
    [/^(ALL|NONE)(?![A-Za-z0-9_])/i, (m) => ({ kind: "block", type: m[1].toUpperCase() as BlockType, args: "" })],
    [/^(NOT|!)/i, () => ({ kind: "not" })],
    [/^(AND|&&)/i, () => ({ kind: "op" })],
    [/^(OR|\|\|)/i, () => ({ kind: "op" })],
    [/^\+/, () => ({ kind: "op" })],
    [/^-/, () => ({ kind: "op" })],
    [/^\(/, () => ({ kind: "(" })],
    [/^\)/, () => ({ kind: ")" })],
    [/^@([A-Za-z][A-Za-z0-9_]*)/, (m) => ({ kind: "block", type: "REF" as BlockType, args: m[1] })],
    [/^(DW|RDM|DM|Y|M|H|N|T|S|D|R)[ \t]*\(([^)\n]*)\)/i,
      (m) => ({ kind: "block", type: m[1].toUpperCase() as BlockType, args: m[2].trim() })],
  ];

  /** AND, OR, + or -, for an operator as written (&& and || included) */
  private static canonical(text: string): string {
    const upper = text.toUpperCase();
    return upper === "&&" ? "AND" : upper === "||" ? "OR" : upper;
  }

  /** @throws Error when the text holds something the editor cannot read */
  static tokenize(text: string): BlockToken[] {
    const tokens: BlockToken[] = [];
    let rest = text.replace(/\r\n?/g, "\n");
    let lineHasCode = false;
    while (rest) {
      const space = rest.match(/^[ \t]+/);
      if (space) {
        rest = rest.slice(space[0].length);
        continue;
      }
      if (rest[0] === "\n") {
        lineHasCode = false;
        rest = rest.slice(1);
        continue;
      }
      const found = BlockTokenizer.PATTERNS.find(([pattern]) => pattern.test(rest));
      if (!found) throw new Error("The block editor can't read: " + rest.split("\n")[0]);
      const match = rest.match(found[0])!;
      rest = rest.slice(match[0].length);
      const token = { text: match[0], ...found[1](match) } as BlockToken;
      if (token.kind === "op") token.text = BlockTokenizer.canonical(match[0]);
      if (token.kind === "comment") {
        token.trailing = lineHasCode;
        // a block comment that runs over lines ends the line of code
        if (match[0].includes("\n")) lineHasCode = false;
      } else {
        lineHasCode = true;
      }
      tokens.push(token);
    }
    return tokens;
  }
}
