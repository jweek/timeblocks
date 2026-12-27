import { TBDateLabels, TBError, TBInterval, TBZone } from "timeblocks";
import { TBControl } from "./tbcontrol";
import { TBScrubberOptions } from "./tbscrubberoptions";
import { ScrubMouseMode } from "./scrubmousemode";
import { ScrubRegion } from "./scrubregion";
import { ScrubCache } from "./scrubcache";
import { ScrubCells } from "./scrubcells";
import { ScrubCellSize } from "./scrubcellsize";
import { ScrubBlend } from "./scrubblend";
import { ScrubChunk } from "./scrubchunk";
import { ScrubGrid } from "./scrubgrid";
import { ScrubLabels } from "./scrublabels";
import { ScrubLayout } from "./scrublayout";
import { ScrubStrip } from "./scrubstrip";
import { TBScrubLevel } from "./tbscrublevel";
import { TBDuration } from "./tbduration";

type Colors = ReturnType<TBScrubber["colors"]>;

/**
 * Rows of cells on a canvas. Time runs across in columns, and with a column interval the ticks of
 * each column are stacked inside it. Drag sideways to scroll, drag up or down to zoom through the
 * levels, use the bar on top to jump. Colors come from the --tb-* custom properties of the stylesheet.
 */
export class TBScrubber extends TBControl<TBScrubberOptions> {
  private static readonly SCROLL = 15;
  private static readonly FOOTER_HEIGHT = 20;
  private static readonly MIN_HANDLE = 15;
  private static readonly MIN_DRAG = 10;
  private static readonly LABEL_GAP = 11;
  private static readonly DIMMED = 0.5;
  private static readonly DEFAULT_DURATION = "1Y";

  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly buffer: HTMLCanvasElement;
  private readonly bufferCtx: CanvasRenderingContext2D;
  private readonly defaultStart = new Date();

  private zone: TBZone = TBZone.machine();
  private labels: TBDateLabels = new TBDateLabels();
  private scrubLabels = new ScrubLabels(this.labels, this.zone);
  private columnSeconds = TBInterval.DAY;
  private levelIndex = -1;
  private layout!: ScrubLayout;
  private caches: ScrubCache[] = [];

  private offsetX = 0;
  private cell = 10;
  /** the width of the labels at the left of stacked cells, 0 when each column is one cell */
  private gutter = 0;

  private mode = ScrubMouseMode.IDLE;
  private startX = 0;
  private startY = 0;
  private startOffset = 0;
  private startCell = 0;
  private startLevel = 0;
  private anchorMs = 0;
  private lastMove = 0;

  constructor(container: HTMLElement, options: TBScrubberOptions) {
    super(container, "tb-scrubber", options);
    this.canvas = this.el("canvas", "tb-scrubber__canvas");
    this.canvas.setAttribute("role", "img");
    this.canvas.setAttribute("aria-label", "Schedule timeline");
    this.buffer = document.createElement("canvas");
    const ctx = this.canvas.getContext("2d");
    const bufferCtx = this.buffer.getContext("2d");
    if (!ctx || !bufferCtx) throw new TBError("Could not get a canvas context");
    this.ctx = ctx;
    this.bufferCtx = bufferCtx;
    this.root.appendChild(this.canvas);

    this.listen(this.canvas, "pointerdown", (e: PointerEvent) => this.down(e));
    this.listen(this.canvas, "pointermove", (e: PointerEvent) => this.move(e));
    this.listen(this.canvas, "pointerup", (e: PointerEvent) => this.up(e));
    this.listen(this.canvas, "pointercancel", (e: PointerEvent) => this.up(e));
    this.listen(this.canvas, "wheel", (e: WheelEvent) => this.wheel(e));
    // drawing in the next frame keeps a resize from notifying again in the same one
    const view = this.root.ownerDocument.defaultView!;
    let frame = 0;
    const observer = new ResizeObserver(() => {
      view.cancelAnimationFrame(frame);
      frame = view.requestAnimationFrame(() => this.redraw());
    });
    observer.observe(this.root);
    this.onDestroy(() => {
      view.cancelAnimationFrame(frame);
      observer.disconnect();
    });
    this.watchTheme(() => this.redraw());

    this.levelIndex = options.levels?.length ? options.level ?? options.levels.length - 1 : -1;
    try {
      this.rebuild(true);
      this.redraw();
    } catch (error) {
      // options that cannot be drawn leave nothing on the page
      this.destroy();
      throw error;
    }
  }

  /** the first visible pixel across the content */
  get scrollOffset(): number {
    return this.offsetX;
  }

  /** the width of a cell in pixels */
  get cellWidth(): number {
    return this.cell;
  }

  /** the index of the zoom level, or -1 without levels */
  getLevel(): number {
    return this.levelIndex;
  }

  /** moves to the next finer level, keeping the center of the view in place */
  zoomIn(): void {
    this.setLevel(this.levelIndex + 1);
  }

  /** moves to the next coarser level, keeping the center of the view in place */
  zoomOut(): void {
    this.setLevel(this.levelIndex - 1);
  }

  /** moves to a level, keeping the center of the view in place. Out of range does nothing */
  setLevel(index: number): void {
    const x = this.center();
    this.zoomTo(index, x, this.anchorAt(x));
    this.report();
  }

  /** scrolls to a percentage of the whole, 0 to 100 */
  scrollToPercent(percent: number): void {
    const p = Math.min(Math.max(percent, 0), 100) / 100;
    this.offsetX = this.clampX(p * (this.contentWidth - this.viewWidth));
    this.redraw();
  }

  /** reads the colors again and draws */
  redraw(): void {
    const width = this.root.clientWidth;
    if (width > 0 && this.canvas.width !== width) this.canvas.width = width;
    const height = this.totalHeight();
    if (this.canvas.height !== height) this.canvas.height = height;
    this.buffer.width = this.canvas.width;
    this.buffer.height = this.canvas.height;
    const ctx = this.bufferCtx;
    const colors = this.colors();
    ctx.font = colors.font;
    this.gutter = this.measureGutter(ctx);
    this.offsetX = this.clampX(this.offsetX);
    ctx.clearRect(0, 0, this.buffer.width, this.buffer.height);
    ctx.fillStyle = colors.bg;
    ctx.fillRect(0, 0, this.buffer.width, this.buffer.height);
    const [first, last] = this.visible();
    this.caches.forEach((cache) => cache.show(this.layout.columnStartIndex(first), this.layout.columnStartIndex(last) - 1));
    this.drawCells(ctx, colors, first, last);
    this.drawLines(ctx, colors, first, last);
    this.drawLabels(ctx, colors);
    this.drawBar(ctx, colors);
    if (this.showFooter) this.drawFooter(ctx, colors, first, last);
    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    this.ctx.drawImage(this.buffer, 0, 0);
  }

  protected optionsChanged(partial: Partial<TBScrubberOptions>): void {
    const sizes = ["tickInterval", "columnInterval", "cellWidth", "cellHeight", "levels", "level"];
    if ("levels" in partial || "level" in partial) {
      const levels = this.options.levels;
      this.levelIndex = levels?.length ? this.options.level ?? levels.length - 1 : -1;
    }
    this.rebuild(sizes.some((key) => key in partial));
    this.redraw();
  }

  // ---- state ----

  /** takes the zone, labels, rows, tick and range from the options and empties the caches */
  private rebuild(resetSizes: boolean): void {
    const o = this.options;
    if (!o.rows.length) throw new TBError("rows must not be empty");
    const levels = o.levels;
    if (levels?.length) {
      for (const key of ["tickInterval", "columnInterval", "cellWidth", "cellHeight"] as const) {
        if (o[key] !== undefined) throw new TBError(`${key} comes from the levels, so it can't be given with them`);
      }
      levels.forEach((level, i) => this.checkLevel(level, i));
      if (!Number.isInteger(this.levelIndex) || this.levelIndex < 0 || this.levelIndex >= levels.length) {
        throw new TBError(`level must be from 0 to ${levels.length - 1}`);
      }
    }
    const level: TBScrubLevel | undefined = levels?.[this.levelIndex];
    const tick = level ? level.tickInterval : o.tickInterval ?? TBInterval.DAY;
    const columnInterval = level ? level.columnInterval : o.columnInterval;

    this.zone = TBZone.of(o.timeZone ?? o.rows[0].layers[0].schedule.timeZone);
    for (const row of o.rows) {
      for (const layer of row.layers) {
        if (layer.schedule.timeZone !== this.zone.name) {
          throw new TBError(`A layer is read in ${layer.schedule.timeZone} and the scrubber shows ${this.zone.name}`);
        }
      }
    }
    this.labels = o.labels ?? new TBDateLabels(this.zone, o.locale);
    this.scrubLabels = new ScrubLabels(this.labels, this.zone);
    this.columnSeconds = columnInterval ?? tick;

    const startMs = (o.startDate ?? this.defaultStart).getTime();
    const duration = o.duration ?? TBScrubber.DEFAULT_DURATION;
    const length = typeof duration === "number" ? TBDuration.of(duration) : TBDuration.parse(duration);
    const endMs = length.addTo(new Date(startMs), this.zone).getTime();
    if (endMs <= startMs) throw new TBError(`The duration ${length.toString() || "0"} ends at or before the start`);
    this.layout =
      columnInterval !== undefined
        ? new ScrubGrid(this.zone, startMs, tick, columnInterval, endMs)
        : new ScrubStrip(new ScrubCells(this.zone, startMs, tick), endMs);
    const budget = o.cacheCells ?? 5000;
    this.caches = o.rows.map((row) => new ScrubCache(row, this.layout.cells, this.layout.total, budget));

    if (resetSizes) {
      this.cell = ScrubCellSize.clamp(level?.cellWidth ?? o.cellWidth ?? ScrubCellSize.defaultWidth(this.columnSeconds));
    }
    // the first touch of every row finds out now whether a schedule can be read over the range
    this.caches.forEach((cache) => cache.show(0, 0));
  }

  private checkLevel(level: TBScrubLevel, index: number): void {
    try {
      if (level.columnInterval !== undefined) ScrubGrid.check(level.tickInterval, level.columnInterval);
      else if (!Number.isInteger(level.tickInterval) || level.tickInterval < 1) {
        throw new TBError("tickInterval must be a whole number of seconds, 1 or more");
      }
    } catch (error) {
      throw new TBError(`Level ${index}: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  private get showFooter(): boolean {
    return this.options.showFooter ?? true;
  }

  private get stacked(): boolean {
    return this.layout.cellsPerColumn > 1;
  }

  private get chrome(): number {
    return TBScrubber.SCROLL + (this.showFooter ? TBScrubber.FOOTER_HEIGHT : 0);
  }

  private totalHeight(): number {
    const stacks = this.options.rows.length * this.layout.cellsPerColumn;
    const height = this.options.height ?? (this.stacked ? 300 : 120);
    if (height === "auto") return this.chrome + stacks * this.autoCellHeight();
    return Math.max(height, this.chrome + stacks);
  }

  /** the height of a cell in "auto": the option, cut down so the canvas stays under the limit */
  private autoCellHeight(): number {
    const stacks = this.options.rows.length * this.layout.cellsPerColumn;
    const wanted = this.options.cellHeight ?? (this.stacked ? ScrubCellSize.STACKED_HEIGHT : ScrubCellSize.HEIGHT);
    return Math.max(1, Math.min(wanted, Math.floor((ScrubCellSize.MAX_AUTO - this.chrome) / stacks)));
  }

  /** the height of a cell: the canvas shared among the cells that stack in it, or the auto height */
  private get cellHeight(): number {
    if (this.options.height === "auto") return this.autoCellHeight();
    const stacks = this.options.rows.length * this.layout.cellsPerColumn;
    return Math.max(1, Math.floor((this.canvas.height - this.chrome) / stacks));
  }

  private get bandHeight(): number {
    return this.cellHeight * this.layout.cellsPerColumn;
  }

  private get contentWidth(): number {
    return this.layout.columnCount * this.cell;
  }

  private get viewWidth(): number {
    return Math.max(0, this.canvas.width - this.gutter);
  }

  private clampX(offset: number): number {
    return Math.max(0, Math.min(offset, this.contentWidth - this.viewWidth));
  }

  /** the colors and font from the stylesheet */
  private colors() {
    const size = this.cssVar("--tb-font-size", "14px");
    const font = this.cssVar("--tb-font", "sans-serif");
    return {
      bg: this.cssVar("--tb-bg", "#ffffff"),
      inactive: this.cssVar("--tb-inactive", "#eeeeee"),
      active: this.cssVar("--tb-active", "#2e7d32"),
      masked: this.cssVar("--tb-masked", "#888888"),
      grid: this.cssVar("--tb-grid", "#cccccc"),
      text: this.cssVar("--tb-text", "#000000"),
      track: this.cssVar("--tb-scroll-track", "#dddddd"),
      handle: this.cssVar("--tb-scroll-handle", "#888888"),
      footerBg: this.cssVar("--tb-footer-bg", "#666666"),
      footerText: this.cssVar("--tb-footer-text", "#ffffff"),
      font: `${size} ${font}`,
    };
  }

  /** the columns in view, as [first, one past the last] */
  private visible(): [number, number] {
    const first = Math.max(0, Math.floor(this.offsetX / this.cell));
    const last = Math.min(this.layout.columnCount, first + Math.ceil(this.viewWidth / this.cell) + 1);
    return [first, last];
  }

  // ---- drawing ----

  private drawCells(ctx: CanvasRenderingContext2D, colors: Colors, first: number, last: number): void {
    const layout = this.layout;
    const h = this.cellHeight;
    const band = this.bandHeight;
    ctx.save();
    ctx.beginPath();
    ctx.rect(this.gutter, TBScrubber.SCROLL, this.viewWidth, band * this.options.rows.length);
    ctx.clip();
    this.options.rows.forEach((row, i) => {
      const top = TBScrubber.SCROLL + i * band;
      const cache = this.caches[i];
      const blend = ScrubBlend.isBlend(row.layers) ? ScrubBlend.table(row.layers) : undefined;
      for (let c = first; c < last; c++) {
        const x = this.gutter + c * this.cell - this.offsetX;
        const start = layout.columnStartIndex(c);
        const count = layout.columnCellCount(c);
        ctx.fillStyle = colors.inactive;
        ctx.fillRect(x, top, this.cell, count * h);
        let run = ScrubChunk.OFF;
        let runStart = 0;
        const flush = (end: number) => {
          if (run === ScrubChunk.OFF || (blend && run === 0)) return;
          if (blend) {
            ctx.fillStyle = blend[run];
            ctx.fillRect(x, top + runStart * h, this.cell, (end - runStart) * h);
            return;
          }
          const dimmed = (run & ScrubChunk.DIM) !== 0;
          ctx.globalAlpha = dimmed ? TBScrubber.DIMMED : 1;
          ctx.fillStyle = dimmed ? colors.masked : row.layers[run & ~ScrubChunk.DIM].color ?? colors.active;
          ctx.fillRect(x, top + runStart * h, this.cell, (end - runStart) * h);
          ctx.globalAlpha = 1;
        };
        for (let k = 0; k < count; k++) {
          const state = cache.cellAt(start + k);
          if (state !== run) {
            flush(k);
            run = state;
            runStart = k;
          }
        }
        flush(count);
      }
    });
    ctx.restore();
  }

  private drawLines(ctx: CanvasRenderingContext2D, colors: Colors, first: number, last: number): void {
    const rows = this.options.rows.length;
    const h = this.cellHeight;
    const band = this.bandHeight;
    ctx.strokeStyle = colors.grid;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let i = 0; i <= rows; i++) {
      ctx.moveTo(this.gutter, TBScrubber.SCROLL + i * band + 0.5);
      ctx.lineTo(this.canvas.width, TBScrubber.SCROLL + i * band + 0.5);
    }
    // the lines between stacked cells are drawn only when the cells are tall enough to tell apart
    if (this.stacked && h >= 6) {
      for (let i = 0; i < rows; i++) {
        for (let k = 1; k < this.layout.cellsPerColumn; k++) {
          const y = TBScrubber.SCROLL + i * band + k * h + 0.5;
          ctx.moveTo(this.gutter, y);
          ctx.lineTo(this.canvas.width, y);
        }
      }
    }
    for (let c = first; c < last; c++) {
      const x = this.gutter + c * this.cell - this.offsetX + 0.5;
      ctx.moveTo(x, TBScrubber.SCROLL);
      ctx.lineTo(x, TBScrubber.SCROLL + band * rows);
    }
    ctx.stroke();
  }

  /** the label of each place in a column, taken from the widest column in view */
  private cellLabels(): { place: number; text: string }[] {
    const layout = this.layout;
    if (!layout.kind || !this.stacked) return [];
    const [first, last] = this.visible();
    let column = first;
    for (let c = first; c < Math.min(last, first + 62); c++) {
      if (layout.columnCellCount(c) > layout.columnCellCount(column)) column = c;
    }
    const start = layout.columnStartIndex(column);
    const labels: { place: number; text: string }[] = [];
    let previous = "";
    for (let k = 0; k < layout.columnCellCount(column); k++) {
      const text = this.scrubLabels.cell(layout.kind, layout.cells.instantAt(start + k));
      if (text !== previous) labels.push({ place: k, text });
      previous = text;
    }
    return labels;
  }

  /** the width the labels of the stacked cells need, or 0 */
  private measureGutter(ctx: CanvasRenderingContext2D): number {
    let widest = 0;
    for (const { text } of this.cellLabels()) widest = Math.max(widest, ctx.measureText(text).width);
    return widest ? Math.ceil(widest) + 8 : 0;
  }

  private drawLabels(ctx: CanvasRenderingContext2D, colors: Colors): void {
    ctx.font = colors.font;
    ctx.textBaseline = "middle";
    ctx.textAlign = "left";
    ctx.fillStyle = colors.text;
    const h = this.cellHeight;
    const band = this.bandHeight;
    const labels = this.cellLabels();
    // no label may run into the one above, whatever font the page gives
    const gap = Math.max(TBScrubber.LABEL_GAP, parseFloat(/([\d.]+)px/.exec(ctx.font)?.[1] ?? "0"));
    this.options.rows.forEach((row, i) => {
      const top = TBScrubber.SCROLL + i * band;
      let lastY = -Infinity;
      for (const { place, text } of labels) {
        // the first label of short cells stays below the scroll bar
        const y = Math.max(top + place * h + h / 2, top + gap / 2);
        if (y - lastY < gap) continue;
        lastY = y;
        ctx.fillText(text, 4, y);
      }
    });
    ctx.textBaseline = "top";
    ctx.lineWidth = 3;
    ctx.strokeStyle = colors.bg;
    this.options.rows.forEach((row, i) => {
      if (!row.name) return;
      const y = TBScrubber.SCROLL + i * band + 3;
      ctx.strokeText(row.name, this.gutter + 3, y);
      ctx.fillText(row.name, this.gutter + 3, y);
    });
  }

  private drawFooter(ctx: CanvasRenderingContext2D, colors: Colors, first: number, last: number): void {
    const top = this.canvas.height - TBScrubber.FOOTER_HEIGHT;
    ctx.fillStyle = colors.footerBg;
    ctx.fillRect(0, top, this.canvas.width, TBScrubber.FOOTER_HEIGHT);
    ctx.strokeStyle = colors.grid;
    ctx.lineWidth = 1;
    ctx.font = colors.font;
    ctx.fillStyle = colors.footerText;
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    // the tier comes from the column width, so scrolling never changes which labels show
    const tier = this.scrubLabels.tier(this.columnSeconds, this.cell, (text) => ctx.measureText(text).width);
    for (let c = first; c < last; c++) {
      const label = this.scrubLabels.header(this.columnSeconds, this.layout.columnStartInstant(c), tier);
      if (!label) continue;
      const x = this.gutter + c * this.cell - this.offsetX;
      ctx.beginPath();
      ctx.moveTo(x + 0.5, top);
      ctx.lineTo(x + 0.5, this.canvas.height);
      ctx.stroke();
      ctx.fillText(label, x + this.cell / 2, top + 4);
    }
  }

  // ---- the bar ----

  private handleGeometry(): { x: number; width: number } {
    const content = this.contentWidth;
    const view = this.viewWidth;
    const width = Math.max(this.canvas.width * (view / content), TBScrubber.MIN_HANDLE);
    const max = content - view;
    return { x: max > 0 ? (this.canvas.width - width) * (this.offsetX / max) : 0, width };
  }

  private drawBar(ctx: CanvasRenderingContext2D, colors: Colors): void {
    ctx.fillStyle = colors.track;
    ctx.fillRect(0, 0, this.canvas.width, TBScrubber.SCROLL);
    if (this.viewWidth >= this.contentWidth) return;
    const handle = this.handleGeometry();
    ctx.fillStyle = colors.handle;
    ctx.fillRect(handle.x, 0, handle.width, TBScrubber.SCROLL);
  }

  // ---- zoom ----

  /** the middle of the part of the canvas that shows cells */
  private center(): number {
    return this.gutter + this.viewWidth / 2;
  }

  /** the start of the column under an x of the canvas, in ms */
  private anchorAt(x: number): number {
    const column = Math.min(this.layout.columnCount - 1, Math.max(0, Math.floor((x - this.gutter + this.offsetX) / this.cell)));
    return this.layout.columnStartInstant(column).getTime();
  }

  /** puts the column that holds an instant under an x of the canvas, as far as the range lets it */
  private placeAnchor(ms: number, x: number): void {
    const index = Math.max(0, Math.min(this.layout.total - 1, this.layout.cells.indexOf(new Date(ms))));
    this.offsetX = this.clampX(this.layout.locate(index).column * this.cell - (x - this.gutter));
  }

  /** moves to a level and keeps the anchor instant at an x of the canvas. Out of range does nothing */
  private zoomTo(index: number, x: number, anchorMs: number): void {
    const levels = this.options.levels;
    if (this.options.lockZoom || !levels?.length || index < 0 || index >= levels.length || index === this.levelIndex) return;
    this.levelIndex = index;
    this.rebuild(true);
    this.canvas.height = this.totalHeight();
    this.gutter = 0;
    this.placeAnchor(anchorMs, x);
    this.redraw();
    // the width of the labels is found while drawing, so the anchor is placed again with it
    this.placeAnchor(anchorMs, x);
    this.redraw();
  }

  // ---- pointer ----

  private region(x: number, y: number): ScrubRegion {
    if (y >= TBScrubber.SCROLL || this.contentWidth <= this.viewWidth) return ScrubRegion.VIEW;
    const handle = this.handleGeometry();
    if (x < handle.x) return ScrubRegion.TRACK_BEFORE;
    if (x > handle.x + handle.width) return ScrubRegion.TRACK_AFTER;
    return ScrubRegion.HANDLE;
  }

  private position(e: MouseEvent): [number, number] {
    const box = this.canvas.getBoundingClientRect();
    return [e.clientX - box.left, e.clientY - box.top];
  }

  private cursor(name: string): void {
    this.canvas.style.setProperty("cursor", name);
  }

  private down(e: PointerEvent): void {
    const [x, y] = this.position(e);
    this.startX = x;
    this.startY = y;
    this.startOffset = this.offsetX;
    this.startCell = this.cell;
    this.startLevel = this.levelIndex;
    this.anchorMs = this.anchorAt(x);
    const region = this.region(x, y);
    if (region === ScrubRegion.HANDLE) this.mode = ScrubMouseMode.HANDLE;
    else if (region === ScrubRegion.TRACK_BEFORE) this.jump(-1);
    else if (region === ScrubRegion.TRACK_AFTER) this.jump(1);
    else this.mode = ScrubMouseMode.PRESSED;
    if (this.mode !== ScrubMouseMode.IDLE) {
      this.canvas.setPointerCapture(e.pointerId);
      this.cursor("grabbing");
    }
    e.preventDefault();
  }

  /** a page along the bar */
  private jump(direction: number): void {
    this.offsetX = this.clampX(this.offsetX + direction * this.viewWidth);
    this.redraw();
    this.report();
  }

  private move(e: PointerEvent): void {
    const [x, y] = this.position(e);
    if (this.mode === ScrubMouseMode.IDLE) {
      const region = this.region(x, y);
      this.cursor(region === ScrubRegion.VIEW ? "grab" : region === ScrubRegion.HANDLE ? "ew-resize" : "pointer");
      return;
    }
    const now = Date.now();
    if (now - this.lastMove < 16) return;
    this.lastMove = now;
    if (this.mode === ScrubMouseMode.PRESSED) {
      const dx = Math.abs(x - this.startX);
      const dy = Math.abs(y - this.startY);
      if (dx > TBScrubber.MIN_DRAG || dy > TBScrubber.MIN_DRAG) {
        this.mode = dx > dy ? ScrubMouseMode.PAN : ScrubMouseMode.ZOOM;
      }
    }
    if (this.mode === ScrubMouseMode.PAN) {
      this.offsetX = this.clampX(this.startOffset + (this.startX - x));
    } else if (this.mode === ScrubMouseMode.ZOOM) {
      this.zoomDrag(y);
    } else if (this.mode === ScrubMouseMode.HANDLE) {
      const handle = this.handleGeometry();
      const travel = this.canvas.width - handle.width;
      if (travel > 0) this.offsetX = this.clampX(this.startOffset + ((x - this.startX) / travel) * (this.contentWidth - this.viewWidth));
    }
    this.redraw();
  }

  /** dragging up zooms in. With levels a step is a drag of zoomSensitivity times the cell width */
  private zoomDrag(y: number): void {
    if (this.options.lockZoom) return;
    const sensitivity = this.options.zoomSensitivity ?? 5;
    if (this.options.levels?.length) {
      const steps = Math.trunc((this.startY - y) / (sensitivity * this.startCell));
      const target = Math.max(0, Math.min(this.options.levels.length - 1, this.startLevel + steps));
      this.cursor(steps >= 0 ? "zoom-in" : "zoom-out");
      this.zoomTo(target, this.startX, this.anchorMs);
      return;
    }
    const change = -Math.ceil((y - this.startY) / sensitivity);
    this.cell = ScrubCellSize.clamp(this.startCell + change);
    this.cursor(change >= 0 ? "zoom-in" : "zoom-out");
    this.placeAnchor(this.anchorMs, this.startX);
  }

  /** the wheel scrolls across, and with Ctrl it zooms through the levels */
  private wheel(e: WheelEvent): void {
    const delta = e.deltaY || e.deltaX;
    if (!delta) return;
    e.preventDefault();
    if (e.ctrlKey && this.options.levels?.length) {
      const [x] = this.position(e);
      this.zoomTo(this.levelIndex + (delta < 0 ? 1 : -1), x, this.anchorAt(x));
    } else {
      this.offsetX = this.clampX(this.offsetX + delta);
      this.redraw();
    }
    this.report();
  }

  private up(e: PointerEvent): void {
    if (this.mode === ScrubMouseMode.IDLE) return;
    this.mode = ScrubMouseMode.IDLE;
    if (this.canvas.hasPointerCapture(e.pointerId)) this.canvas.releasePointerCapture(e.pointerId);
    this.cursor("grab");
    this.report();
  }

  private report(): void {
    this.options.onChange?.({
      offsetX: this.offsetX,
      cellWidth: this.cell,
      level: this.levelIndex >= 0 ? this.levelIndex : undefined,
    });
  }
}
