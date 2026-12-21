/**
 * A comment. One line of text is written as `// text`, several as a block comment. It belongs to
 * the operand that follows it and is written directly above that operand.
 */
export class EditComment {
  text: string;

  constructor(text: string = "") {
    this.text = text;
  }

  /** a comment from its source: `// text` or a block comment */
  static fromSource(source: string): EditComment {
    if (source.startsWith("//")) return new EditComment(source.slice(2).replace(/^ /, "").trimEnd());
    const inner = source.slice(2).replace(/\*\/$/, "");
    return new EditComment(inner.split("\n").map((line) => line.trim()).join("\n").trim());
  }

  /** the lines it is written as */
  toLines(): string[] {
    const text = this.text.replace(/\*\//g, "* /").replace(/\r/g, "");
    if (!text.includes("\n")) return [text ? "// " + text : "//"];
    const lines = text.split("\n");
    return lines.map((line, i) => (i === 0 ? "/* " : "   ") + line + (i === lines.length - 1 ? " */" : ""));
  }
}
