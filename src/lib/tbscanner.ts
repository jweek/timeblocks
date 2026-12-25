/** blanks the comments of lines, one line at a time, remembering whether a block comment is still open */
export class TBScanner {
  private inBlock = false;
  /** the row where the open block comment began */
  private began = 0;

  /** true at the start of a line that is inside a block comment */
  inComment(): boolean {
    return this.inBlock;
  }

  /** the row of a block comment never closed, if one is open */
  unclosed(): number | undefined {
    return this.inBlock ? this.began : undefined;
  }

  /** the line with its comments replaced by spaces, so columns stay where they were */
  strip(line: string, row: number): string {
    const chars = Array.from(line);
    let out = "";
    let i = 0;
    while (i < chars.length) {
      if (this.inBlock) {
        if (chars[i] === "*" && chars[i + 1] === "/") {
          out += "  ";
          i += 2;
          this.inBlock = false;
        } else {
          out += " ";
          i += 1;
        }
      } else if (chars[i] === "/" && chars[i + 1] === "/") {
        out += " ".repeat(chars.length - i);
        break;
      } else if (chars[i] === "/" && chars[i + 1] === "*") {
        out += "  ";
        i += 2;
        this.inBlock = true;
        this.began = row;
      } else {
        out += chars[i];
        i += 1;
      }
    }
    return out;
  }
}
