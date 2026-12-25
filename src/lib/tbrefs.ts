/** finds the `@handle` references in a line of text */
export class TBRefs {
  private static isNameChar(c: string): boolean {
    return /^[A-Za-z0-9_]$/.test(c);
  }

  /**
   * the line with each `@handle` replaced by what `use` answers for the name. An answer of `{ error }` stops it.
   * An `@` must follow a character that is not part of a name
   */
  static replace(line: string, use: (name: string) => string | { error: string }): string | { error: string } {
    const chars = Array.from(line);
    let out = "";
    let i = 0;
    while (i < chars.length) {
      const c = chars[i];
      const afterName = i > 0 && TBRefs.isNameChar(chars[i - 1]);
      if (c === "@" && !afterName) {
        let j = i + 1;
        while (j < chars.length && TBRefs.isNameChar(chars[j])) j++;
        if (j === i + 1) return { error: "an @ must be followed by a name" };
        const answer = use(chars.slice(i + 1, j).join(""));
        if (typeof answer !== "string") return answer;
        out += answer;
        i = j;
      } else {
        out += c;
        i += 1;
      }
    }
    return out;
  }
}
