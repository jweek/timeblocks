import { TBPosition, TBPreparser, TBProblem } from "timeblocks";
import { QueryPalette } from "./querypalette";

/** one query of a file, as the selector lists it */
export interface QueryItem {
  /** the name as written, or `query 1` */
  label: string;
  /** what the selector shows: the `label` of its metadata, else the label */
  display: string;
  /** its place in the file */
  index: number;
  /** the row of its header */
  row: number;
  /** where its own text starts and ends */
  from: TBPosition;
  to: TBPosition;
}

/** The queries of the text in a query editor, when the text is a tb file, and what is wrong with each. */
export class QueryFile {
  readonly pre: TBPreparser;
  readonly items: QueryItem[];
  private cache: TBProblem[] | undefined;

  constructor(text: string) {
    this.pre = TBPreparser.parse(text);
    this.items = this.pre.entries().map((e) => {
      const named = this.pre.meta(e.label, "label")?.value;
      return { label: e.label, display: named ? named : e.label, index: e.index, row: e.row, from: e.from, to: e.to };
    });
  }

  /** true if the text has at least one header */
  get isFile(): boolean {
    return this.items.length > 0;
  }

  find(label: string | undefined): QueryItem | undefined {
    return label === undefined ? undefined : this.items.find((i) => i.label === label);
  }

  /** every problem of the file, in row order */
  problems(): TBProblem[] {
    this.cache ??= this.pre.check();
    return this.cache;
  }

  /** the first thing wrong with a query, or "": a layout problem on its rows, an error read alone, or an expansion error */
  errorOf(item: QueryItem): string {
    const next = this.items[item.index + 1];
    const layout = this.pre.problems().find((p) => p.label === "" && p.row >= item.row && (!next || p.row < next.row));
    if (layout) return layout.message;
    const own = this.pre.queryAt(item.index) ?? "";
    if (own.trim() === "") return `${item.label} has no expression`;
    const alone = this.pre.checkText(own);
    if (alone !== undefined) return alone;
    return this.pre.expandEntry(item.index).problem?.message ?? "";
  }

  /** the handles the active query may refer to: the named queries that do not lead back to it */
  references(item: QueryItem): string[] {
    const names = this.pre.entries().filter((e) => e.name !== undefined && e.name !== null).map((e) => e.label);
    const uses = (label: string): string[] =>
      [...(this.pre.entry(label) ? (this.pre.query(label) ?? "") : "").replace(/\/\/[^\n]*|\/\*[\s\S]*?\*\//g, " ").matchAll(/@([A-Za-z][A-Za-z0-9_]*)/g)].map((m) => m[1]);
    const reaches = (from: string, target: string, seen: Set<string>): boolean => {
      if (from === target) return true;
      if (seen.has(from)) return false;
      seen.add(from);
      return uses(from).some((next) => reaches(next, target, seen));
    };
    return names.filter((n) => n !== item.label && !reaches(n, item.label, new Set()));
  }

  /** the queries `@.subset` names, in the order written, and the names it gives that the file does not have. With no setting, or none of its names in the file, every query */
  subset(): { items: QueryItem[]; missing: string[] } {
    const text = this.pre.meta("", "subset")?.value ?? "";
    const names = [...text.matchAll(/@([A-Za-z][A-Za-z0-9_]*)/g)].map((m) => m[1].toLowerCase());
    const found: QueryItem[] = [];
    const missing: string[] = [];
    for (const name of names) {
      const item = this.items.find((i) => i.label.toLowerCase() === name);
      if (!item) missing.push(name);
      else if (!found.includes(item)) found.push(item);
    }
    return found.length ? { items: found, missing } : { items: this.items, missing: names.length ? missing : [] };
  }

  /** the value of a file setting, `@.key`, or undefined */
  setting(key: string): string | undefined {
    return this.pre.value("", key);
  }

  /** true if a metadata line sits between the first and last row of the text of a query */
  metaInside(item: QueryItem): boolean {
    return this.pre.metas().some((m) => m.row > item.from.row && m.row < item.to.row);
  }

  /** the query with its references expanded */
  expanded(item: QueryItem): string {
    return this.pre.expandEntry(item.index).text ?? "";
  }

  /** the color of a query in the previews */
  color(item: QueryItem): string {
    return QueryPalette.color(this.pre.meta(item.label, "color")?.value, item.index);
  }
}
