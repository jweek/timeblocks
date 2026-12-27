import { TBInstant, TBInterval, TBZone, TimeBlocks } from "timeblocks";
import { BlockReader } from "./blockreader";
import { TBBlockEditor } from "./tbblockeditor";
import { TBControl } from "./tbcontrol";
import { TBHighlighter } from "./tbhighlighter";
import { TBPreview } from "./tbpreview";
import { QueryFile, QueryItem } from "./queryfile";
import { TextPositions } from "./textpositions";
import { ScrubBlend } from "./scrubblend";
import { ScrubGrid } from "./scrubgrid";
import { TBQueryEditorOptions } from "./tbqueryeditoroptions";
import { TBScrubber } from "./tbscrubber";
import { TBScrubRow } from "./tbscrubrow";
import { TBScrubLayer } from "./tbscrublayer";

/**
 * A text box for a schedule, with its words colored, its parse error and a second tab that edits
 * the same schedule as blocks. With a preview it shows the schedule on a scrubber above.
 */
export class TBQueryEditor extends TBControl<TBQueryEditorOptions> {
  private static readonly TICKS = [60, 3600, 86400, TBInterval.WEEK, TBInterval.MONTH];
  private static readonly TICK_NAMES: Record<number, string> = { 1: "Second", 60: "Minute", 300: "5 minutes", 900: "15 minutes", 1800: "30 minutes", 3600: "Hour", 86400: "Day", [TBInterval.WEEK]: "Week", [TBInterval.MONTH]: "Month" };
  private static readonly COLUMN_SECONDS = [TBInterval.HOUR, TBInterval.DAY, TBInterval.WEEK, TBInterval.MONTH, TBInterval.YEAR];
  private static readonly COLUMN_NAMES: Record<string, number> = {
    hour: TBInterval.HOUR, day: TBInterval.DAY, week: TBInterval.WEEK, month: TBInterval.MONTH, year: TBInterval.YEAR,
  };
  private static readonly COLUMNS = [["", "None"], [String(TBInterval.HOUR), "Hour"], [String(TBInterval.DAY), "Day"], [String(TBInterval.WEEK), "Week"], [String(TBInterval.MONTH), "Month"], [String(TBInterval.YEAR), "Year"]];

  private readonly input: HTMLTextAreaElement;
  private readonly highlight: HTMLElement;
  private readonly message: HTMLElement;
  private readonly controlsBox: HTMLElement;
  private readonly previewBox: HTMLElement;
  private readonly previewError: HTMLElement;
  private readonly description: HTMLElement;
  private readonly textTab: HTMLButtonElement;
  private readonly blocksTab: HTMLButtonElement;
  private readonly textPanel: HTMLElement;
  private readonly blocksPanel: HTMLElement;
  private readonly blocks: TBBlockEditor;
  private readonly selectorBox: HTMLElement;
  private scrubber: TBScrubber | null = null;
  /** the queries of the text, when it is a tb file */
  private file: QueryFile | undefined;
  /** the label of the query the description and the blocks follow */
  private active: string | undefined;
  /** the query whose text the blocks hold now */
  private blocksFor: string | undefined;
  /** what the selector shows now, so it is drawn again only when it changes */
  private selectorKey = "";
  /** the locale the text of a file sets */
  private fileLocale: string | undefined;
  private error = "";
  private stale = false;
  private preview: TBPreview | undefined;

  constructor(container: HTMLElement, options: TBQueryEditorOptions = {}) {
    super(container, "tb-query", options);
    this.preview = options.preview;

    this.controlsBox = this.el("div", "tb-query__controls");
    this.previewBox = this.el("div", "tb-query__preview");
    this.previewError = this.el("div", "tb-query__preview-error");
    this.previewError.setAttribute("role", "alert");
    this.textTab = this.button("Text", () => this.show(false), { pressed: true, className: "tb-button tb-query__tab" });
    this.blocksTab = this.button("Blocks", () => this.show(true), { pressed: false, className: "tb-button tb-query__tab" });
    this.description = this.el("span", "tb-query__description");
    const tabs = this.el("div", "tb-query__tabs", this.textTab, this.blocksTab, this.description);

    // a div, not a pre: a page that styles every pre would change its line height and break the match with the text field
    this.highlight = this.el("div", "tb-query__highlight");
    this.highlight.setAttribute("aria-hidden", "true");
    this.input = this.el("textarea", "tb-query__input");
    this.input.spellcheck = false;
    this.input.setAttribute("aria-label", "Schedule");
    // the one field of the control that belongs to the page's form
    this.input.removeAttribute("form");
    if (options.name) this.input.name = options.name;
    this.input.defaultValue = options.schedule ?? "";
    this.message = this.el("div", "tb-query__error");
    this.message.setAttribute("role", "alert");
    this.textPanel = this.el("div", "tb-query__text", this.el("div", "tb-query__editor", this.highlight, this.input), this.message);
    this.blocksPanel = this.el("div", "tb-query__blocks");
    this.blocksPanel.hidden = true;
    this.blocks = new TBBlockEditor(this.blocksPanel, {
      // setSchedule below fills it, since the text of a file of queries is not one schedule
      timeZone: options.timeZone,
      onChange: (text) => this.fromBlocks(text),
      onOpen: (handle) => this.setActive(handle),
    });

    this.selectorBox = this.el("div", "tb-query__selector");
    this.selectorBox.hidden = true;
    this.root.append(this.controlsBox, this.previewError, this.previewBox, this.selectorBox, tabs, this.textPanel, this.blocksPanel);
    this.listen(this.input, "input", () => this.typed());
    // the form cannot point at a field that is hidden behind the blocks
    this.listen(this.input, "invalid", () => this.show(false));
    // on the document, since the editor may be put in a form after it is made
    this.listen(document, "reset", (event) => this.formReset(event));
    this.onDestroy(() => {
      this.blocks.destroy();
      this.scrubber?.destroy();
    });
    this.setSchedule(options.schedule ?? "");
  }

  getSchedule(): string {
    return this.input.value;
  }

  /** why the text is not a schedule, or "" */
  getError(): string {
    return this.error;
  }

  setSchedule(text: string): void {
    this.input.value = text;
    this.applyFileSettings(text);
    this.stale = true;
    // a new text starts at its first query
    this.active = undefined;
    this.update();
    // the blocks on screen are of the old text
    if (!this.blocksPanel.hidden) this.show(true);
  }

  /** what the text of a tb file sets for the editor when the text is given: `@.column` and `@.locale`. They are starting values: what the page gave, and what the user changes with the controls, comes first */
  private applyFileSettings(text: string): void {
    this.fileLocale = undefined;
    const file = new QueryFile(text);
    if (!file.isFile) return;
    const locale = file.setting("locale");
    if (locale) {
      try {
        this.fileLocale = Intl.getCanonicalLocales(locale)[0];
      } catch {
        // not a language tag: the setting is ignored, and `tb lint` does not look at it
      }
    }
    const column = TBQueryEditor.COLUMN_NAMES[(file.setting("column") ?? "").toLowerCase()];
    const preview = this.preview;
    if (column && preview && preview.columnInterval === undefined && ScrubGrid.allows(preview.tickInterval, column)) {
      this.preview = { ...preview, columnInterval: column };
    }
  }

  /** the language of the labels: the page's, else the file's, else the machine's */
  private locale(): string | undefined {
    return this.options.locale ?? this.fileLocale;
  }

  /** the label of the active query of a tb file, or undefined for a single schedule */
  getActive(): string | undefined {
    return this.file ? this.active : undefined;
  }

  /** makes a query of a tb file the active one. Nothing happens for a label the file does not have */
  setActive(label: string): void {
    if (!this.file?.find(label) || label === this.active) return;
    this.active = label;
    this.update();
    this.options.onActive?.(label);
  }

  /** the active query with its references expanded, or the single schedule */
  getQuery(): string {
    const item = this.file?.find(this.active);
    return this.file && item ? this.file.expanded(item) : this.input.value;
  }

  /** shows another preview, or none with undefined */
  setPreview(preview: TBPreview | undefined): void {
    this.preview = preview;
    this.update();
  }

  protected optionsChanged(partial: Partial<TBQueryEditorOptions>): void {
    if ("name" in partial) this.input.name = partial.name ?? "";
    if (partial.schedule !== undefined) {
      this.input.defaultValue = partial.schedule;
      this.setSchedule(partial.schedule);
    }
    if (partial.preview !== undefined || "preview" in partial) this.setPreview(partial.preview);
    else this.update();
  }

  // ---- state ----

  /** the form the editor is in was reset. The browser puts the text back after this event, and then the rest follows it */
  private formReset(event: Event): void {
    if (event.target !== this.input.form) return;
    const timer = setTimeout(() => {
      if (event.defaultPrevented) return;
      this.setSchedule(this.input.value);
      this.options.onChange?.(this.input.value, this.error, this.preview);
    });
    this.onDestroy(() => clearTimeout(timer));
  }

  private typed(): void {
    this.stale = true;
    this.update();
    this.options.onChange?.(this.input.value, this.error, this.preview);
  }

  private fromBlocks(text: string): void {
    this.writeBack(text);
    this.stale = false;
    this.update();
    this.options.onChange?.(this.input.value, this.error, this.preview);
  }

  /** puts the text of the blocks in place of the text of the active query, and changes nothing else in the file */
  private writeBack(text: string): void {
    const file = this.file;
    const item = file?.find(this.active);
    if (!file || !item) {
      this.input.value = text;
      return;
    }
    const whole = this.input.value;
    const [start, end] = TextPositions.range(whole, item.from, item.to);
    // the new text starts as the old did: a space after the colon, or the row below
    const lead = /^\s*/.exec(whole.slice(start, end))![0] || " ";
    this.input.value = whole.slice(0, start) + lead + text.trim() + whole.slice(end);
  }

  /** whether the block editor can read the text */
  private readable(text: string): boolean {
    try {
      BlockReader.read(text);
      return true;
    } catch {
      return false;
    }
  }

  /** the text of the active query as written, which the blocks edit */
  private ownText(file: QueryFile, item: QueryItem): string {
    const whole = this.input.value;
    const [start, end] = TextPositions.range(whole, item.from, item.to);
    return whole.slice(start, end);
  }

  /** why the library rejects the text, or "" */
  private check(text: string): string {
    if (text.replace(/\/\/[^\n]*|\/\*[\s\S]*?\*\//g, "").trim() === "") return "";
    try {
      new TimeBlocks(text, { timeZone: this.options.timeZone });
      return "";
    } catch (thrown) {
      return thrown instanceof Error ? thrown.message : String(thrown);
    }
  }

  private update(): void {
    const text = this.input.value;
    const file = new QueryFile(text);
    this.file = file.isFile ? file : undefined;
    if (this.file) {
      this.updateFile(this.file);
      return;
    }
    this.selectorBox.hidden = true;
    this.selectorBox.replaceChildren();
    this.selectorKey = "";
    this.highlight.innerHTML = TBHighlighter.highlight(text) + "\n";
    this.error = this.check(text);
    this.message.textContent = this.error;
    this.input.setCustomValidity(this.error);
    this.input.setAttribute("aria-invalid", String(this.error !== ""));
    this.blocksTab.disabled = this.error !== "";
    this.description.textContent = this.describeText(text);
    if (this.error && !this.blocksPanel.hidden) this.show(false);
    this.drawPreview();
  }

  /** the query a file starts on: the one `@.primary` names, else the first */
  private static primaryOf(file: QueryFile): QueryItem {
    const name = /@([A-Za-z][A-Za-z0-9_]*)/.exec(file.setting("primary") ?? "")?.[1].toLowerCase();
    return file.items.find((item) => item.label.toLowerCase() === name) ?? file.items[0];
  }

  /** the text box, selector, problems, description and preview for the text of a tb file */
  private updateFile(file: QueryFile): void {
    this.highlight.innerHTML = TBHighlighter.highlightFile(this.input.value) + "\n";
    const before = this.active;
    if (!file.find(this.active)) this.active = TBQueryEditor.primaryOf(file).label;
    const item = file.find(this.active)!;
    this.drawSelector(file, item);
    const problems = file.problems();
    this.message.replaceChildren(
      ...problems.slice(0, 5).map((p) => this.el("div", "", `row ${p.row}: ${p.label ? p.label + ": " : ""}${p.message}`)),
      ...(problems.length > 5 ? [this.el("div", "", `and ${problems.length - 5} more`)] : [])
    );
    this.error = file.errorOf(item);
    this.input.setAttribute("aria-invalid", String(problems.length > 0));
    const problem = problems[0];
    this.input.setCustomValidity(problem ? `row ${problem.row}: ${problem.message}` : "");
    const inside = file.metaInside(item);
    const readable = this.error !== "" || this.readable(this.ownText(file, item));
    this.blocksTab.disabled = this.error !== "" || inside || !readable;
    this.blocksTab.title = inside ? "a metadata line is inside this query" : !readable ? "the block editor can't read this query" : "";
    this.description.textContent = this.error ? "" : this.describeText(file.expanded(item));
    if (!this.blocksPanel.hidden) {
      if (!this.blocksTab.disabled) this.blocks.setOptions({ references: file.references(item) });
      if (this.blocksTab.disabled) this.show(false);
      else if (this.blocksFor !== item.label) this.show(true);
    }
    this.drawPreview();
    if (before !== this.active && before !== undefined) this.options.onActive?.(this.active);
  }

  /** the selector of the queries, and the choice of view when there are several */
  private drawSelector(file: QueryFile, item: QueryItem): void {
    const view = this.preview?.view ?? "rows";
    const several = file.items.length > 1 && this.preview !== undefined;
    const key = JSON.stringify([file.items.map((i) => [i.label, i.display]), item.label, several, view]);
    this.selectorBox.hidden = false;
    if (key === this.selectorKey) return;
    this.selectorKey = key;
    const query = this.select(file.items.map((i) => [i.label, i.display]), item.label, (value) => this.setActive(value));
    query.setAttribute("aria-label", "Query");
    this.selectorBox.replaceChildren(this.el("label", "tb-query__field", "Query", query));
    if (several) {
      const views = this.select([["rows", "Rows"], ["composite", "Composite"], ["selected", "Selected"]], view, (value) => {
        this.preview = { ...this.preview!, view: value as "composite" | "rows" | "selected" };
        this.update();
        this.options.onChange?.(this.input.value, this.error, this.preview);
      });
      views.setAttribute("aria-label", "View");
      this.selectorBox.append(this.el("label", "tb-query__field", "View", views));
    }
  }

  /** the description of a valid schedule, or "" */
  private describeText(text: string): string {
    if (this.error || this.options.describe === false) return "";
    if (text.replace(/\/\/[^\n]*|\/\*[\s\S]*?\*\//g, "").trim() === "") return "";
    try {
      return new TimeBlocks(text, { timeZone: this.options.timeZone }).describe({ locale: this.locale() });
    } catch {
      return "";
    }
  }

  private show(blocks: boolean): void {
    const item = this.file?.find(this.active);
    if (blocks && item && this.file) this.blocks.setOptions({ references: this.file.references(item) });
    else if (blocks) this.blocks.setOptions({ references: undefined });
    if (blocks && (this.stale || (item && this.blocksFor !== item.label))) {
      this.blocks.setSchedule(this.file && item ? this.ownText(this.file, item) : this.input.value);
      this.blocksFor = item?.label;
      this.stale = false;
    }
    this.textPanel.hidden = blocks;
    this.blocksPanel.hidden = !blocks;
    this.textTab.setAttribute("aria-pressed", String(!blocks));
    this.blocksTab.setAttribute("aria-pressed", String(blocks));
  }

  // ---- preview ----

  private drawPreview(): void {
    const preview = this.preview;
    this.controlsBox.replaceChildren();
    this.controlsBox.hidden = !preview?.controls;
    if (preview?.controls) this.drawControls(preview);
    this.previewBox.hidden = !preview;
    this.previewError.textContent = "";
    if (!preview) {
      this.scrubber?.destroy();
      this.scrubber = null;
      return;
    }
    // with an error the scrubber stays and goes blank, so the page does not move
    const file = this.file;
    if (!file && this.error) {
      this.blank(preview);
      return;
    }
    try {
      const shown = file ? this.fileRows(file, preview) : this.scheduleRows();
      if (!shown.rows) {
        this.blank(preview);
        this.previewError.textContent = shown.note;
        return;
      }
      const rowsView = file !== undefined && file.items.length > 1 && (preview.view ?? "rows") === "rows";
      const settings = {
        rows: shown.rows,
        startDate: preview.startDate,
        duration: preview.duration,
        tickInterval: preview.tickInterval,
        // the rows view is one cell per tick in each row, as `tb show` draws it
        columnInterval: rowsView ? undefined : preview.columnInterval,
        // each row a fixed height, and the zoom is the tick size of the controls
        height: rowsView ? ("auto" as const) : undefined,
        cellHeight: rowsView ? 24 : undefined,
        lockZoom: rowsView,
        timeZone: shown.zone,
        locale: this.locale(),
        labels: this.options.labels,
      };
      if (this.scrubber) this.scrubber.setOptions(settings);
      else this.scrubber = new TBScrubber(this.previewBox, settings);
      this.previewError.textContent = shown.note;
    } catch (thrown) {
      this.blank(preview);
      this.previewError.textContent = thrown instanceof Error ? thrown.message : String(thrown);
    }
  }

  /** the one row of a single schedule */
  private scheduleRows(): { rows: TBScrubRow[]; zone: string; note: string } {
    const empty = this.input.value.replace(/\/\/[^\n]*|\/\*[\s\S]*?\*\//g, "").trim() === "";
    const tb = new TimeBlocks(empty ? "NONE" : this.input.value, { timeZone: this.options.timeZone });
    return { rows: [new TBScrubRow("", [new TBScrubLayer(tb)])], zone: tb.timeZone, note: "" };
  }

  /** the rows of a tb file: the queries blended in one row, or one row for each. Queries with a problem are left out */
  private fileRows(file: QueryFile, preview: TBPreview): { rows?: TBScrubRow[]; zone: string; note: string } {
    const zone = TBZone.of(this.options.timeZone).name;
    const view = preview.view ?? "rows";
    const own = file.find(this.active);
    if (view === "selected" && own) {
      if (file.errorOf(own)) return { zone, note: `not shown: ${own.label}` };
      const tb = new TimeBlocks(file.expanded(own), { timeZone: this.options.timeZone });
      return { rows: [new TBScrubRow("", [new TBScrubLayer(tb, file.color(own))])], zone, note: "" };
    }
    // the preview draws the queries of `@.subset`, as `tb show` does
    const subset = file.subset();
    const usable = subset.items.filter((i) => file.errorOf(i) === "");
    const notes: string[] = [];
    const skipped = [...subset.items.filter((i) => !usable.includes(i)).map((i) => i.label), ...subset.missing];
    if (skipped.length) notes.push(`not shown: ${skipped.join(", ")}`);
    if (!usable.length) return { zone, note: notes.join("; ") };
    const read = (item: QueryItem) => new TimeBlocks(file.expanded(item), { timeZone: this.options.timeZone });
    if (file.items.length === 1) return { rows: [new TBScrubRow("", [new TBScrubLayer(read(usable[0]), file.color(usable[0]))])], zone, note: "" };
    if (view === "rows") {
      return { rows: usable.map((i) => new TBScrubRow(i.display, [new TBScrubLayer(read(i), file.color(i))])), zone, note: notes.join("; ") };
    }
    const blended = usable.slice(0, ScrubBlend.MAX_LAYERS);
    if (usable.length > blended.length) notes.push(`showing ${blended.length} of ${usable.length}`);
    return { rows: [new TBScrubRow("", blended.map((i) => new TBScrubLayer(read(i), file.color(i), "blend")))], zone, note: notes.join("; ") };
  }

  /** the scrubber with nothing on in it. If the preview's own settings are what failed, it keeps the settings it had */
  private blank(preview: TBPreview): void {
    const rows = [new TBScrubRow("", [new TBScrubLayer(new TimeBlocks("NONE", { timeZone: this.options.timeZone }))])];
    try {
      if (this.scrubber) this.scrubber.setOptions({ rows });
      else {
        this.scrubber = new TBScrubber(this.previewBox, {
          rows,
          startDate: preview.startDate,
          duration: preview.duration,
          tickInterval: preview.tickInterval,
          columnInterval: preview.columnInterval,
          timeZone: this.options.timeZone,
          locale: this.locale(),
          labels: this.options.labels,
        });
      }
    } catch {
      this.scrubber?.destroy();
      this.scrubber = null;
      this.scrubber = new TBScrubber(this.previewBox, { rows, timeZone: this.options.timeZone });
    }
  }

  /** the start date, tick size, duration and column interval fields */
  private drawControls(preview: TBPreview): void {
    const zone = TBZone.of(this.options.timeZone);
    const p = zone.wallClock(TBInstant.of(preview.startDate));
    const iso = `${String(p.year).padStart(4, "0")}-${String(p.month).padStart(2, "0")}-${String(p.day).padStart(2, "0")}`;
    const change = (partial: Partial<TBPreview>) => {
      this.preview = { ...preview, ...partial };
      this.drawPreview();
      this.options.onChange?.(this.input.value, this.error, this.preview);
    };
    const date = this.field("date", iso, "", (value) => {
      const [y, m, d] = value.split("-").map(Number);
      if (y && m && d) change({ startDate: zone.toInstant(y, m, d).toDate() });
    });
    const sizes = [...new Set([...(preview.tickIntervals ?? TBQueryEditor.TICKS), preview.tickInterval])].sort((a, b) => a - b);
    // a tick and a column that cannot be drawn together are fitted: choosing a tick moves the columns to the
    // smallest span that holds it, and choosing columns moves the tick to the finest size that fits
    const tick = this.select(sizes.map((s) => [String(s), TBQueryEditor.TICK_NAMES[s] ?? `${s} seconds`]), String(preview.tickInterval), (value) => {
      const size = Number(value);
      const column = preview.columnInterval;
      const fits = !column || ScrubGrid.allows(size, column);
      change({ tickInterval: size, columnInterval: fits ? column : TBQueryEditor.COLUMN_SECONDS.find((c) => ScrubGrid.allows(size, c)) });
    });
    const duration = this.field("text", String(preview.duration), "1Y, 1W + 1D", (value) => change({ duration: value }));
    duration.setAttribute("aria-label", "Duration");
    const columns = this.select(TBQueryEditor.COLUMNS, preview.columnInterval ? String(preview.columnInterval) : "", (value) => {
      const column = value ? Number(value) : undefined;
      const fits = !column || ScrubGrid.allows(preview.tickInterval, column);
      // with no size that fits, the tick stays and the scrubber goes blank with the reason
      const size = fits ? preview.tickInterval : sizes.find((s) => ScrubGrid.allows(s, column!)) ?? preview.tickInterval;
      change({ columnInterval: column, tickInterval: size });
    });
    const label = (text: string, field: HTMLElement) => this.el("label", "tb-query__field", text, field);
    this.controlsBox.append(label("Start", date), label("Tick size", tick), label("Duration", duration), label("Columns", columns));
  }
}
