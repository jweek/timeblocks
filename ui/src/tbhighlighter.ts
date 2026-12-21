/**
 * Turns schedule text into HTML in which every token is a span with a class. Text between tokens
 * is escaped and kept as it is, so the text of the result is the text that was given.
 */
export class TBHighlighter {
  private static readonly UNITS = "years?|months?|weeks?|days?|hours?|minutes?|seconds?|[YMWDHNS]";
  private static readonly NAMES =
    "JAN(?:UARY)?|FEB(?:RUARY)?|MAR(?:CH)?|APR(?:IL)?|MAY|JUN(?:E)?|JUL(?:Y)?|AUG(?:UST)?|SEP(?:TEMBER)?|OCT(?:OBER)?|NOV(?:EMBER)?|DEC(?:EMBER)?|MON(?:DAY)?|TUE(?:SDAY)?|WED(?:NESDAY)?|THU(?:RSDAY)?|FRI(?:DAY)?|SAT(?:URDAY)?|SUN(?:DAY)?";

  /** the token classes, in the order they are tried */
  private static readonly RULES: [string, RegExp][] = [
    ["comment", /\/\/[^\n]*|\/\*[\s\S]*?(?:\*\/|$)/y],
    ["date", /\d{4}\/\d{1,2}(?:\/\d{1,2})?|\d{1,2}\/\d{1,2}/y],
    ["time", /\d{1,2}:\d{2}(?::\d{2})?/y],
    ["unit", new RegExp(`\\d+\\s*(?:${TBHighlighter.UNITS})(?![A-Za-z])`, "iy")],
    ["number", /\d+/y],
    ["block", /(?:DW|RDM|DM|[YMHNSTDR])(?=\s*\()|(?:ALL|NONE)(?![A-Za-z0-9_])/iy],
    ["operator", /(?:AND|OR|NOT)(?![A-Za-z0-9_])|&&|\|\||!|\+/iy],
    ["alias", new RegExp(`(?:${TBHighlighter.NAMES})(?![A-Za-z])`, "iy")],
    ["separator", /[,()]/y],
  ];

  /** @returns HTML with a span of class tb-tok-<kind> around every token */
  static highlight(text: string): string {
    let html = "";
    let plain = "";
    let depth = 0; // how deep inside the parentheses of a block
    let blockOpen = false; // the last token was a block, so a parenthesis opens its arguments
    const flush = () => {
      html += TBHighlighter.escape(plain);
      plain = "";
    };
    const put = (kind: string, value: string) => {
      flush();
      html += `<span class="tb-tok-${kind}">${TBHighlighter.escape(value)}</span>`;
    };
    for (let i = 0; i < text.length; ) {
      let matched = false;
      for (const [kind, rule] of TBHighlighter.RULES) {
        rule.lastIndex = i;
        const m = rule.exec(text);
        if (!m || !m[0]) continue;
        let value = m[0];
        let name = kind;
        if (kind === "separator") {
          if (value === "(" && blockOpen) depth++;
          else if (value === ")" && depth > 0) depth--;
        }
        blockOpen = kind === "block";
        if (kind === "block" && /^(ALL|NONE)$/i.test(value)) blockOpen = false;
        put(name, value);
        i += value.length;
        matched = true;
        break;
      }
      if (matched) continue;
      // a dash is a range inside a block and an operator outside
      if (text[i] === "-") {
        put(depth > 0 ? "separator" : "operator", "-");
        blockOpen = false;
      } else {
        plain += text[i];
        if (!/\s/.test(text[i])) blockOpen = false;
      }
      i++;
    }
    flush();
    return html;
  }

  private static escape(text: string): string {
    return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }
}
