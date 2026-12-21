import { TBInstant, TBInterval, TBZone, TimeBlocks } from "timeblocks";
import { TBBlockEditor } from "./tbblockeditor";
import { TBControl } from "./tbcontrol";
import { TBHighlighter } from "./tbhighlighter";
import { TBPreview } from "./tbpreview";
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
  private scrubber: TBScrubber | null = null;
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
    this.message = this.el("div", "tb-query__error");
    this.message.setAttribute("role", "alert");
    this.textPanel = this.el("div", "tb-query__text", this.el("div", "tb-query__editor", this.highlight, this.input), this.message);
    this.blocksPanel = this.el("div", "tb-query__blocks");
    this.blocksPanel.hidden = true;
    this.blocks = new TBBlockEditor(this.blocksPanel, {
      schedule: options.schedule ?? "",
      timeZone: options.timeZone,
      onChange: (text) => this.fromBlocks(text),
    });

    this.root.append(this.controlsBox, this.previewError, this.previewBox, tabs, this.textPanel, this.blocksPanel);
    this.listen(this.input, "input", () => this.typed());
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
    this.stale = true;
    this.update();
  }

  /** shows another preview, or none with undefined */
  setPreview(preview: TBPreview | undefined): void {
    this.preview = preview;
    this.update();
  }

  protected optionsChanged(partial: Partial<TBQueryEditorOptions>): void {
    if (partial.schedule !== undefined) this.setSchedule(partial.schedule);
    if (partial.preview !== undefined || "preview" in partial) this.setPreview(partial.preview);
    else this.update();
  }

  // ---- state ----

  private typed(): void {
    this.stale = true;
    this.update();
    this.options.onChange?.(this.input.value, this.error, this.preview);
  }

  private fromBlocks(text: string): void {
    this.input.value = text;
    this.stale = false;
    this.update();
    this.options.onChange?.(text, this.error, this.preview);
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
    this.highlight.innerHTML = TBHighlighter.highlight(text) + "\n";
    this.error = this.check(text);
    this.message.textContent = this.error;
    this.input.setAttribute("aria-invalid", String(this.error !== ""));
    this.blocksTab.disabled = this.error !== "";
    this.description.textContent = this.describeText(text);
    if (this.error && !this.blocksPanel.hidden) this.show(false);
    this.drawPreview();
  }

  /** the description of a valid schedule, or "" */
  private describeText(text: string): string {
    if (this.error || this.options.describe === false) return "";
    if (text.replace(/\/\/[^\n]*|\/\*[\s\S]*?\*\//g, "").trim() === "") return "";
    try {
      return new TimeBlocks(text, { timeZone: this.options.timeZone }).describe({ locale: this.options.locale });
    } catch {
      return "";
    }
  }

  private show(blocks: boolean): void {
    if (blocks && this.stale) {
      this.blocks.setSchedule(this.input.value);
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
    if (this.error) {
      this.blank(preview);
      return;
    }
    const empty = this.input.value.replace(/\/\/[^\n]*|\/\*[\s\S]*?\*\//g, "").trim() === "";
    try {
      const tb = new TimeBlocks(empty ? "NONE" : this.input.value, { timeZone: this.options.timeZone });
      const settings = {
        rows: [new TBScrubRow("", [new TBScrubLayer(tb)])],
        startDate: preview.startDate,
        duration: preview.duration,
        tickInterval: preview.tickInterval,
        columnInterval: preview.columnInterval,
        timeZone: tb.timeZone,
        locale: this.options.locale,
        labels: this.options.labels,
      };
      if (this.scrubber) this.scrubber.setOptions(settings);
      else this.scrubber = new TBScrubber(this.previewBox, settings);
    } catch (thrown) {
      this.blank(preview);
      this.previewError.textContent = thrown instanceof Error ? thrown.message : String(thrown);
    }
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
          locale: this.options.locale,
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
