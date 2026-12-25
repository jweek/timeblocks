import { TBEntry } from "./tbentry";
import { TBError } from "./tberror";
import { TBMeta } from "./tbmeta";
import { TBProblem } from "./tbproblem";
import { TBRefs } from "./tbrefs";
import { TBScanner } from "./tbscanner";
import { TBStop } from "./tbstop";
import { TimeBlocks } from "./timeblocks";

/** what expanding a query gives: its text, or what is wrong */
export interface TBExpansion {
  text?: string;
  problem?: TBProblem;
}

interface Body {
  entry: TBEntry;
  /** each line with the row it was written on, with comments replaced by spaces */
  lines: { row: number; text: string }[];
}

interface Head {
  /** where the header starts, and where its text starts, in characters */
  at: number;
  after: number;
  name: string | undefined;
}

/**
 * The text of a tb file or of a typed expression, split into its queries and its metadata. A query is plain text
 * that `TimeBlocks` reads.
 */
export class TBPreparser {
  /** the most characters a query may have once its references are expanded */
  private static readonly LIMIT = 100000;

  private bodies: Body[] = [];
  private metaLines: TBMeta[] = [];
  /** the errors in the layout of the text, which stop it being used */
  private layout: TBProblem[] = [];

  private static isName(c: string): boolean {
    return /^[A-Za-z0-9_]$/.test(c);
  }

  private static isLetter(c: string | undefined): boolean {
    return c !== undefined && /^[A-Za-z]$/.test(c);
  }

  private static joined(body: Body): string {
    return body.lines.map((l) => l.text).join("\n");
  }

  static empty(): TBPreparser {
    return new TBPreparser();
  }

  /** reads a file. It never throws: what is wrong with it is in `problems()` and `check()` */
  static parse(source: string): TBPreparser {
    return TBPreparser.read(source, false);
  }

  /** reads typed text. Text before the first header is a query too, and an unnamed query is labelled by its expression */
  static parseInline(source: string): TBPreparser {
    return TBPreparser.read(source, true);
  }

  private static read(source: string, inline: boolean): TBPreparser {
    const file = new TBPreparser();
    const input = source.startsWith("\ufeff") ? source.slice(1) : source;
    const scanner = new TBScanner();
    let unnamed = 0;
    const state = { complained: false };
    input.split("\n").forEach((raw, index) => {
      const row = index + 1;
      const line = raw.endsWith("\r") ? raw.slice(0, -1) : raw;
      if (!scanner.inComment()) {
        const meta = TBPreparser.readMeta(line, row);
        if (meta) {
          file.metaLines.push(meta);
          return;
        }
      }
      const stripped = Array.from(scanner.strip(line, row));
      const trimmed = stripped.join("").trim();
      const failure = TBPreparser.lineError(trimmed);
      if (failure) {
        file.layout.push({ label: "", row, message: failure });
        return;
      }
      const found = TBPreparser.headers(stripped);
      if ("error" in found) {
        file.layout.push({ label: "", row, message: found.error });
        return;
      }
      const heads = found.heads;
      const first = heads.length ? heads[0].at : stripped.length;
      const written = Array.from(line);
      // the column after the last character from `a` to `b` of the line as written that is not blank
      const endOf = (a: number, b: number): number | undefined => {
        for (let i = b - 1; i >= a; i--) if (!/\s/.test(written[i])) return i + 2;
        return undefined;
      };
      // the text before a header belongs to the entry before it, unless it is blank
      const before = stripped.slice(0, first).join("");
      if (heads.length === 0 || before.trim() !== "") file.pushText(row, before, endOf(0, first), inline, state);
      heads.forEach((head, k) => {
        let label: string;
        if (head.name !== undefined) label = head.name;
        else {
          unnamed += 1;
          label = `query ${unnamed}`;
        }
        const at = file.bodies.length;
        const from = { row, column: head.after + 1 };
        file.bodies.push({ entry: { label, name: head.name, row, index: at, from, to: { ...from } }, lines: [] });
        const stop = k + 1 < heads.length ? heads[k + 1].at : stripped.length;
        const rest = stripped.slice(head.after, stop).join("");
        if (rest.trim() !== "") file.pushText(row, rest, endOf(head.after, stop), inline, state);
      });
    });
    const open = scanner.unclosed();
    if (open !== undefined) file.layout.push({ label: "", row: open, message: "a /* comment is never closed" });
    if (inline) {
      for (const body of file.bodies.filter((b) => b.entry.name === undefined)) {
        body.entry.label = body.lines.map((l) => l.text).join(" ").split(/\s+/).filter((w) => w !== "").join(" ");
      }
    }
    file.checkNames();
    return file;
  }

  /** `@handle.key: value` or `@.key: value`, if the line is one */
  private static readMeta(line: string, row: number): TBMeta | undefined {
    const found = /^\s*@([A-Za-z0-9_]*)\.([A-Za-z0-9_-]+):(.*)$/.exec(line);
    if (!found) return undefined;
    const [, name, key, value] = found;
    // an empty name is a setting of the file: `@.primary: @john`
    if (name !== "" && !TBPreparser.isLetter(name[0])) return undefined;
    return { name: name.toLowerCase(), key: key.toLowerCase(), value: value.trim(), row };
  }

  /** an `@` line that is neither a header, metadata nor part of a query */
  private static lineError(trimmed: string): string | undefined {
    if (!trimmed.startsWith("@")) return undefined;
    const rest = trimmed.slice(1);
    const end = rest.search(/[^A-Za-z0-9_]/);
    const name = end < 0 ? rest : rest.slice(0, end);
    const tail = end < 0 ? "" : rest.slice(end);
    if (tail.trim() === "") return `a header needs a colon: @${name}:`;
    if (name === "" && tail.startsWith(".")) return "a setting line is @.key: value";
    if (TBPreparser.isLetter(name[0]) && tail.startsWith(".")) return "a metadata line is @handle.key: value";
    return undefined;
  }

  /** the headers of a line: where each starts, where its text starts, and its name (undefined for `@:`) */
  private static headers(chars: string[]): { heads: Head[] } | { error: string } {
    const heads: Head[] = [];
    let i = 0;
    while (i < chars.length) {
      if (chars[i] === "@" && (i === 0 || /\s/.test(chars[i - 1]))) {
        let j = i + 1;
        while (j < chars.length && TBPreparser.isName(chars[j])) j++;
        if (j < chars.length && chars[j] === ":") {
          const name = chars.slice(i + 1, j).join("");
          if (name !== "" && !TBPreparser.isLetter(name[0])) return { error: `a name starts with a letter: @${name}:` };
          heads.push({ at: i, after: j + 1, name: name === "" ? undefined : name });
          i = j + 1;
          continue;
        }
      }
      i += 1;
    }
    return { heads };
  }

  /** `end` is the column after the last character of the text as written that is not blank, if there is one */
  private pushText(row: number, line: string, end: number | undefined, inline: boolean, state: { complained: boolean }): void {
    if (this.bodies.length === 0) {
      if (line.trim() === "") return;
      if (!inline) {
        if (!state.complained) {
          state.complained = true;
          this.layout.push({ label: "", row, message: "an expression comes before the first header: start a query with @handle:" });
        }
        return;
      }
      const from = { row, column: 1 };
      this.bodies.push({ entry: { label: "", name: undefined, row, index: this.bodies.length, from, to: { ...from } }, lines: [] });
    }
    const body = this.bodies[this.bodies.length - 1];
    if (end !== undefined) body.entry.to = { row, column: end };
    body.lines.push({ row, text: line });
  }

  private checkNames(): void {
    const seen = new Map<string, number>();
    for (const body of this.bodies) {
      const name = body.entry.name;
      if (name === undefined) continue;
      const key = name.toLowerCase();
      const first = seen.get(key);
      if (first !== undefined) {
        this.layout.push({
          label: body.entry.label,
          row: body.entry.row,
          message: `${body.entry.label} is defined twice, at rows ${first} and ${body.entry.row}`,
        });
      } else seen.set(key, body.entry.row);
    }
  }

  /** adds the queries of `other`, and returns where they are. A name defined in both throws a TBError */
  merge(other: TBPreparser): { start: number; end: number } {
    const start = this.bodies.length;
    for (const body of other.bodies) {
      const name = body.entry.name;
      if (name !== undefined && this.find(name)) throw new TBError(`${name} is defined twice`);
    }
    for (const body of other.bodies) {
      body.entry.index += start;
      this.bodies.push(body);
    }
    this.metaLines.push(...other.metaLines);
    this.layout.push(...other.layout);
    return { start, end: this.bodies.length };
  }

  /** the errors in the layout of the text. A text with any cannot be used */
  problems(): TBProblem[] {
    return [...this.layout];
  }

  entries(): TBEntry[] {
    return this.bodies.map((b) => b.entry);
  }

  metas(): TBMeta[] {
    return [...this.metaLines];
  }

  private find(label: string): Body | undefined {
    const want = label.trim().toLowerCase();
    return this.bodies.find((b) => b.entry.label.toLowerCase() === want);
  }

  entry(label: string): TBEntry | undefined {
    return this.find(label)?.entry;
  }

  /** the text of an entry, with its comments replaced by spaces and its references as written */
  query(label: string): string | undefined {
    const body = this.find(label);
    return body ? TBPreparser.joined(body) : undefined;
  }

  /** the text of the entry at `index`, as `query` */
  queryAt(index: number): string | undefined {
    const body = this.bodies[index];
    return body ? TBPreparser.joined(body) : undefined;
  }

  /** the last value written for `@name.key: value`, and its row. A file setting, `@.key`, has the name "" */
  meta(name: string, key: string): { value: string; row: number } | undefined {
    const want = name.trim().toLowerCase();
    for (let i = this.metaLines.length - 1; i >= 0; i--) {
      const m = this.metaLines[i];
      if (m.name === want && m.key === key) return { value: m.value, row: m.row };
    }
    return undefined;
  }

  /** `name` as a handle: with or without the `@`, any case. Blank is the file */
  private static handleName(handle: string): string {
    return handle.trim().replace(/^@/, "").toLowerCase();
  }

  /** the keys set for a query, in the order first written. A blank handle gives the keys set for the file (`@.key`) */
  keys(handle: string): string[] {
    const want = TBPreparser.handleName(handle);
    const keys: string[] = [];
    for (const m of this.metaLines) if (m.name === want && !keys.includes(m.key)) keys.push(m.key);
    return keys;
  }

  /** the last value written for a key of a query, or of the file for a blank handle */
  value(handle: string, key: string): string | undefined {
    return this.meta(TBPreparser.handleName(handle), key.trim().toLowerCase())?.value;
  }

  /**
   * sets a key of a query, or of the file for a blank handle: the last value written is replaced, else the key is added.
   * The text this was read from is not changed.
   * @throws TBError for a query that is not in the file, a key that is not letters, digits, `_` and `-`, or a value of more than one line
   */
  setValue(handle: string, key: string, value: string): void {
    const name = TBPreparser.handleName(handle);
    if (name !== "" && this.indexOf(name) === undefined) throw new TBError(`@${name} is not defined`);
    const lower = key.trim().toLowerCase();
    if (!/^[a-z0-9_-]+$/.test(lower)) throw new TBError(`a key is letters, digits, _ and -: "${lower}"`);
    if (/[\r\n]/.test(value)) throw new TBError("a value is one line");
    for (let i = this.metaLines.length - 1; i >= 0; i--) {
      const m = this.metaLines[i];
      if (m.name === name && m.key === lower) {
        m.value = value.trim();
        return;
      }
    }
    this.metaLines.push({ name, key: lower, value: value.trim(), row: 0 });
  }

  /** the position of the query called `name` */
  indexOf(name: string): number | undefined {
    const want = name.toLowerCase();
    const at = this.bodies.findIndex((b) => b.entry.name !== undefined && b.entry.name.toLowerCase() === want);
    return at < 0 ? undefined : at;
  }

  /** the query at `index` with every `@handle` in it replaced by `( that query )` */
  expandEntry(index: number): TBExpansion {
    return TBPreparser.result(() => this.expandIndex(index, [], new Map()));
  }

  /** a typed expression with every `@handle` in it expanded */
  expandText(source: string): TBExpansion {
    const scanner = new TBScanner();
    const lines = source.split("\n").map((l, i) => ({ row: i + 1, text: scanner.strip(l.endsWith("\r") ? l.slice(0, -1) : l, i + 1) }));
    return TBPreparser.result(() => this.expandLines("", lines, [], new Map()));
  }

  private static result(run: () => string): TBExpansion {
    try {
      return { text: run() };
    } catch (error) {
      if (error instanceof TBStop) return { problem: error.problem };
      throw error;
    }
  }

  private expandIndex(index: number, stack: number[], memo: Map<number, string>): string {
    const done = memo.get(index);
    if (done !== undefined) return done;
    const at = stack.indexOf(index);
    if (at >= 0) {
      const cycle = stack.slice(at);
      // the same cycle reads the same from whichever query it was found from
      const low = cycle.indexOf(Math.min(...cycle));
      const turned = [...cycle.slice(low), ...cycle.slice(0, low)];
      const names = [...turned, turned[0]].map((i) => this.bodies[i].entry.label);
      const head = this.bodies[turned[0]].entry;
      throw new TBStop({ label: head.label, row: head.row, message: `a cycle: ${names.join(" -> ")}` });
    }
    stack.push(index);
    const body = this.bodies[index];
    let result: string;
    try {
      result = this.expandLines(body.entry.label, body.lines, stack, memo);
    } finally {
      stack.pop();
    }
    const trimmed = result.trim();
    memo.set(index, trimmed);
    return trimmed;
  }

  private expandLines(label: string, lines: { row: number; text: string }[], stack: number[], memo: Map<number, string>): string {
    let out = "";
    let first = true;
    for (const { row, text: line } of lines) {
      const problem = (message: string): TBStop => new TBStop({ label, row, message });
      let inner: TBStop | undefined;
      const expanded = TBRefs.replace(line, (name) => {
        const index = this.indexOf(name);
        if (index === undefined) return { error: `@${name} is not defined` };
        try {
          return `( ${this.expandIndex(index, stack, memo)} )`;
        } catch (error) {
          if (error instanceof TBStop) {
            inner = error;
            return { error: "" };
          }
          throw error;
        }
      });
      if (typeof expanded !== "string") throw inner ?? problem(expanded.error);
      if (!first) out += "\n";
      first = false;
      out += expanded;
      if (out.length > TBPreparser.LIMIT) throw problem(`${label === "" ? "the expression" : label} expands to more than ${TBPreparser.LIMIT} characters`);
    }
    return out;
  }

  /** what `TimeBlocks` makes of one query read alone, every `@handle` standing for `ALL` */
  private static aloneError(lines: { row: number; text: string }[]): string | undefined {
    const source = lines
      .map((l) => {
        const swapped = TBRefs.replace(l.text, () => "ALL");
        return typeof swapped === "string" ? swapped : l.text;
      })
      .join("\n");
    try {
      new TimeBlocks(source, { timeZone: "UTC" });
      return undefined;
    } catch (error) {
      return error instanceof Error ? error.message : String(error);
    }
  }

  /** the message the parser gives for an expression read alone, every `@handle` standing for `ALL` */
  checkText(source: string): string | undefined {
    return TBPreparser.aloneError(source.split("\n").map((t, i) => ({ row: i + 1, text: t })));
  }

  /** every problem, in row order: the layout, each query read alone, and each expansion */
  check(): TBProblem[] {
    const found: TBProblem[] = [...this.layout];
    for (const body of this.bodies) {
      const label = body.entry.label;
      if (body.lines.every((l) => l.text.trim() === "")) found.push({ label, row: body.entry.row, message: `${label} has no expression` });
      else {
        const message = TBPreparser.aloneError(body.lines);
        if (message !== undefined) found.push({ label, row: body.entry.row, message });
      }
    }
    const seen = new Set<string>();
    for (const body of this.bodies) {
      const { problem } = this.expandEntry(body.entry.index);
      if (!problem) continue;
      const key = `${problem.label}\u0000${problem.row}\u0000${problem.message}`;
      if (!seen.has(key)) {
        seen.add(key);
        found.push(problem);
      }
    }
    if (this.bodies.length === 0 && this.layout.length === 0) found.push({ label: "", row: 1, message: "the file has no queries" });
    // a stable sort, so problems on one row keep the order they were found in
    return found.map((p, i) => ({ p, i })).sort((a, b) => a.p.row - b.p.row || a.i - b.i).map((x) => x.p);
  }
}
