import { BlockType } from "./blocktype";
import { EditNode } from "./editnode";
import { EditRepeat } from "./editrepeat";
import { EditToggle } from "./edittoggle";

/** One block such as DW(mon-fri), with the values its controls show. */
export class EditBlock extends EditNode {
  static readonly TOGGLES: Partial<Record<BlockType, EditToggle>> = {
    DW: { min: 1, size: 7, inclusive: true, columns: 7, names: ["mon", "tue", "wed", "thu", "fri", "sat", "sun"] },
    DM: { min: 1, size: 31, inclusive: true, columns: 7 },
    RDM: { min: 1, size: 31, inclusive: true, columns: 7 },
    M: { min: 1, size: 12, inclusive: true, columns: 6, names: ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"] },
    H: { min: 0, size: 24, inclusive: false, columns: 12 },
    N: { min: 0, size: 60, inclusive: false, columns: 10 },
    S: { min: 0, size: 60, inclusive: false, columns: 10 },
  };

  private static readonly UNITS: Record<string, string> = {
    Y: "Y", YEAR: "Y", YEARS: "Y", M: "M", MONTH: "M", MONTHS: "M", W: "W", WEEK: "W", WEEKS: "W",
    D: "D", DAY: "D", DAYS: "D", H: "H", HOUR: "H", HOURS: "H", N: "N", MINUTE: "N", MINUTES: "N",
    S: "S", SECOND: "S", SECONDS: "S",
  };

  readonly type: BlockType;
  /** the toggles that are on, as values (DW, DM, RDM, M, H, N, S) */
  values: number[] = [];
  /** the text of a Y block, or the handle of a REF block */
  text: string = "";
  /** the entries of a D or T block */
  list: string[] = [];
  repeat: EditRepeat = { every: "", everyUnit: "D", lasts: "", lastsUnit: "H", date: "", time: "", count: "" };

  constructor(type: BlockType) {
    super();
    this.type = type;
    if (type === "D" || type === "T") this.list = [""];
  }

  /** a block read from text. The args are what is inside the parentheses */
  static read(type: BlockType, args: string): EditBlock {
    const block = new EditBlock(type);
    const parts = args.split(",").map((part) => part.trim());
    const toggle = EditBlock.TOGGLES[type];
    if (toggle) block.values = EditBlock.readToggles(toggle, parts);
    if (type === "Y" || type === "REF") block.text = args;
    if (type === "D" || type === "T") block.list = parts;
    if (type === "R") block.repeat = EditBlock.readRepeat(parts);
    return block;
  }

  /** the block without NOT, or null when there is nothing to write */
  toText(): string | null {
    const type = this.type;
    if (type === "ALL" || type === "NONE") return type;

    const toggle = EditBlock.TOGGLES[type];
    if (toggle) {
      if (!this.values.length) return null;
      const ranges: [number, number][] = [];
      for (const value of [...this.values].sort((a, b) => a - b)) {
        const range = ranges[ranges.length - 1];
        if (range && value === range[1] + 1) range[1] = value;
        else ranges.push([value, value]);
      }
      const name = (v: number) => toggle.names?.[v - toggle.min] ?? String(v);
      const parts = ranges.map(([from, to]) => {
        if (!toggle.inclusive) return from === to ? name(from) : `${from}-${to + 1}`;
        return from === to ? name(from) : `${name(from)}-${name(to)}`;
      });
      return `${type}(${parts.join(", ")})`;
    }

    if (type === "REF") return this.text.trim() ? `@${this.text.trim()}` : null;
    if (type === "Y") return this.text.trim() ? `Y(${this.text.trim()})` : null;

    if (type === "D" || type === "T") {
      const parts = this.list.map((part) => part.trim()).filter(Boolean);
      return parts.length ? `${type}(${parts.join(", ")})` : null;
    }

    const r = this.repeat;
    if (!r.every || !r.lasts) return null;
    const parts = [r.every + r.everyUnit, r.lasts + r.lastsUnit];
    // a start time that is only an hour is written with minutes
    const time = /^\d{1,2}$/.test(r.time) ? r.time + ":00" : r.time;
    let start = [r.date, time].filter(Boolean).join(" ");
    if (r.count && !start) start = "00:00";
    if (start) parts.push(start);
    if (r.count) parts.push(r.count);
    return `R(${parts.join(", ")})`;
  }

  // mirrors how the library turns points and ranges into bits
  private static readToggles(toggle: EditToggle, parts: string[]): number[] {
    const { min, size, inclusive, names } = toggle;
    const index = (text: string) => {
      const named = names?.indexOf(text.toLowerCase()) ?? -1;
      return named >= 0 ? named : parseInt(text, 10) - min;
    };
    const clamp = (i: number) => Math.max(0, Math.min(i, inclusive ? size - 1 : size));
    const on = new Set<number>();
    const fill = (from: number, to: number) => {
      for (let i = from; i <= to; i++) on.add(i);
    };
    for (const part of parts) {
      if (!part.includes("-")) {
        on.add(index(part));
        continue;
      }
      let [from, to] = part.split("-").map((end) => clamp(index(end.trim())));
      if (!inclusive && from !== to) to -= 1;
      if (from <= to) fill(from, to);
      else {
        fill(from, size - 1);
        fill(0, to);
      }
    }
    return [...on].filter((i) => i >= 0 && i < size).sort((a, b) => a - b).map((i) => i + min);
  }

  private static readRepeat(parts: string[]): EditRepeat {
    const interval = (text = "") => {
      const unit = text.replace(/[\d\s]/g, "").toUpperCase();
      return [text.replace(/\D/g, ""), EditBlock.UNITS[unit] ?? "D"];
    };
    const [every, everyUnit] = interval(parts[0]);
    const [lasts, lastsUnit] = interval(parts[1]);
    let date = "";
    let time = "";
    for (const word of (parts[2] ?? "").split(/\s+/).filter(Boolean)) {
      if (/^\d{1,2}(:\d{1,2}){0,2}$/.test(word)) time = word;
      else date = word;
    }
    return { every, everyUnit, lasts, lastsUnit, date, time, count: parts[3] ?? "" };
  }
}
