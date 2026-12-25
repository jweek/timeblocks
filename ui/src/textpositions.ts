import type { TBPosition } from "timeblocks";

/** Turns the row and column of a preparser position into a place in the text of a text box. */
export class TextPositions {
  /** the index in `text` of a position. A column counts characters (code points), and the text may start with a BOM, which the preparser skips */
  static offset(text: string, position: TBPosition): number {
    let start = text.startsWith("\ufeff") ? 1 : 0;
    for (let row = 1; row < position.row; row++) {
      const next = text.indexOf("\n", start);
      if (next < 0) return text.length;
      start = next + 1;
    }
    let at = start;
    for (let column = 1; column < position.column && at < text.length && text[at] !== "\n"; column++) {
      at += text.codePointAt(at)! > 0xffff ? 2 : 1;
    }
    return at;
  }

  /** the start and end of the text of an entry, from its `from` to its `to` */
  static range(text: string, from: TBPosition, to: TBPosition): [number, number] {
    return [TextPositions.offset(text, from), TextPositions.offset(text, to)];
  }
}
