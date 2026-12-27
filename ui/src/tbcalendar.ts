import { TBBits, TBDateLabels, TBError, TBInstant, TBInterval, TBRangeData, TBZone } from "timeblocks";
import type { TBWallClock } from "timeblocks";
import { TBControl } from "./tbcontrol";
import { TBCalendarOptions } from "./tbcalendaroptions";
import { TBCalendarSchedule } from "./tbcalendarschedule";
import { TBCalendarView } from "./tbcalendarview";

/** how a cell is laid out: the first tick, the ticks in a row and the number of ticks */
type Plan = { start: Date; tick: number; count: number };

/**
 * Year, month, week, day and hour views of schedules, drawn into the container. Weeks start on Monday.
 * Cells are painted with the --tb-sched-<type> colors of the stylesheet.
 */
export class TBCalendar extends TBControl<TBCalendarOptions> {
  private static readonly VIEWS: TBCalendarView[] = ["year", "month", "week", "day", "hour"];

  private readonly schedules: TBCalendarSchedule[] = [];
  private zone: TBZone = TBZone.machine();
  private labels: TBDateLabels = new TBDateLabels();

  constructor(container: HTMLElement, options: TBCalendarOptions = {}) {
    super(container, "tb-calendar", options);
    try {
      this.prepare();
      this.render();
    } catch (error) {
      // options that cannot be drawn leave nothing on the page
      this.destroy();
      throw error;
    }
  }

  /** the view shown */
  get viewType(): TBCalendarView {
    return this.options.viewType ?? "month";
  }

  /** a moment in what is shown */
  get displayDate(): Date {
    return this.options.displayDate ?? new Date();
  }

  addSchedule(schedule: TBCalendarSchedule): void {
    this.schedules.push(schedule);
    this.render();
  }

  clearSchedules(): void {
    this.schedules.length = 0;
    this.render();
  }

  protected optionsChanged(): void {
    this.prepare();
    this.render();
  }

  // ---- state ----

  private prepare(): void {
    this.zone = TBZone.of(this.options.timeZone);
    this.labels = this.options.labels ?? new TBDateLabels(this.zone, this.options.locale);
    if (!TBCalendar.VIEWS.includes(this.viewType)) throw new TBError("Invalid view type: " + this.viewType);
  }

  private parts(date: Date): TBWallClock {
    return this.zone.wallClock(TBInstant.of(date));
  }

  /** the instant a wall clock time has in the zone. Fields past their range carry into the next */
  private at(year: number, month: number, day: number, hour: number = 0): Date {
    const d = new Date(0);
    d.setUTCFullYear(year, month - 1, day);
    d.setUTCHours(hour, 0, 0, 0);
    return this.zone
      .toInstant(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate(), d.getUTCHours())
      .toDate();
  }

  /** the start of the period the view shows */
  private periodStart(date: Date): Date {
    const p = this.parts(date);
    switch (this.viewType) {
      case "year":
        return this.at(p.year, 1, 1);
      case "month":
        return this.at(p.year, p.month, 1);
      case "week":
        return this.at(p.year, p.month, p.day - (p.weekday - 1));
      case "day":
        return this.at(p.year, p.month, p.day);
      default:
        return this.at(p.year, p.month, p.day, p.hour);
    }
  }

  /** the display date a number of periods away */
  private step(direction: number): Date {
    const p = this.parts(this.periodStart(this.displayDate));
    switch (this.viewType) {
      case "year":
        return this.at(p.year + direction, 1, 1);
      case "month":
        return this.at(p.year, p.month + direction, 1);
      case "week":
        return this.at(p.year, p.month, p.day + 7 * direction);
      case "day":
        return this.at(p.year, p.month, p.day + direction);
      default:
        return this.at(p.year, p.month, p.day, p.hour + direction);
    }
  }

  private change(partial: Partial<TBCalendarOptions>): void {
    this.options = { ...this.options, ...partial };
    this.prepare();
    this.render();
    this.options.onChange?.({ viewType: this.viewType, displayDate: this.displayDate });
  }

  // ---- drawing ----

  private render(): void {
    this.root.replaceChildren();
    const start = this.periodStart(this.displayDate);
    if (this.options.showNav ?? true) this.root.append(this.header(start));
    const body = this.el("div", "tb-calendar__body");
    switch (this.viewType) {
      case "year":
        body.append(this.yearTable(start));
        break;
      case "month":
        body.append(this.monthTable(start));
        break;
      case "week":
        body.append(this.hourTable(start, "week"));
        break;
      case "day":
        body.append(this.hourTable(start, "day"));
        break;
      default:
        body.append(this.hourTable(start, "hour"));
    }
    this.root.append(body);
  }

  private title(start: Date): string {
    switch (this.viewType) {
      case "year":
        return this.labels.year(start);
      case "month":
        return this.labels.monthYear(start);
      case "week": {
        const p = this.parts(start);
        return `${this.labels.date(start)} - ${this.labels.date(this.at(p.year, p.month, p.day + 6))}`;
      }
      case "day":
        return this.labels.date(start);
      default:
        return this.labels.dateTime(start);
    }
  }

  private header(start: Date): HTMLElement {
    const choices = TBCalendar.VIEWS.map((view) => [view, view[0].toUpperCase() + view.slice(1)]);
    const view = this.select(choices, this.viewType, (value) => this.change({ viewType: value as TBCalendarView }), "tb-select tb-calendar__view");
    view.setAttribute("aria-label", "View");
    const title = this.el("div", "tb-calendar__title", this.title(start));
    title.setAttribute("aria-live", "polite");
    return this.el(
      "div",
      "tb-calendar__header",
      this.button("Previous", () => this.change({ displayDate: this.step(-1) }), { className: "tb-button tb-calendar__previous" }),
      this.button("Today", () => this.change({ displayDate: new Date() }), { className: "tb-button tb-calendar__today" }),
      this.button("Next", () => this.change({ displayDate: this.step(1) }), { className: "tb-button tb-calendar__next" }),
      title,
      view
    );
  }

  /** one range of bits for each schedule */
  private evaluate(plan: Plan): TBBits[] {
    return this.schedules.map(
      (s) => s.inZone(this.zone.name).getRangeData(plan.start, plan.tick, plan.count).bits
    );
  }

  /** the schedules that are on at tick i */
  private active(bits: TBBits[], i: number): TBCalendarSchedule[] {
    return this.schedules.filter((_, k) => bits[k].get(i));
  }

  private cell(tag: "td" | "th", text: string, active: TBCalendarSchedule[] = []): HTMLTableCellElement {
    const cell = this.el(tag, "tb-calendar__cell", text);
    if (!active.length) return cell;
    cell.classList.add("tb-calendar__cell--on");
    cell.title = active.map((s) => s.title).filter(Boolean).join(", ");
    // each type's color is a custom property, and several types are mixed in equal parts
    let color = "";
    active.forEach((s, k) => {
      const own = `var(--tb-sched-${s.type}, var(--tb-active))`;
      color = k === 0 ? own : `color-mix(in srgb, ${color} ${(k / (k + 1)) * 100}%, ${own})`;
    });
    cell.style.setProperty("background-color", color);
    return cell;
  }

  private table(className: string): HTMLTableElement {
    const table = this.el("table", "tb-calendar__table " + className);
    table.setAttribute("role", "grid");
    return table;
  }

  private yearTable(start: Date): HTMLElement {
    const p = this.parts(start);
    const plan: Plan = { start, tick: TBInterval.MONTH, count: 12 };
    const bits = this.evaluate(plan);
    const table = this.table("tb-calendar__year");
    const body = this.el("tbody");
    for (let row = 0; row < 4; row++) {
      const tr = this.el("tr");
      for (let col = 0; col < 3; col++) {
        const month = row * 3 + col + 1;
        tr.append(this.cell("td", this.labels.monthName(month, true), this.active(bits, month - 1)));
      }
      body.append(tr);
    }
    table.append(body);
    table.setAttribute("aria-label", String(p.year));
    return table;
  }

  private monthTable(start: Date): HTMLElement {
    const p = this.parts(start);
    const days = new Date(Date.UTC(p.year, p.month, 0)).getUTCDate();
    const bits = this.evaluate({ start, tick: TBInterval.DAY, count: days });
    const table = this.table("tb-calendar__month");
    const head = this.el("tr");
    for (let weekday = 1; weekday <= 7; weekday++) {
      head.append(this.cell("th", this.labels.weekdayName(weekday, true)));
    }
    table.append(this.el("thead", "", head));
    const body = this.el("tbody");
    let row = this.el("tr");
    for (let blank = 1; blank < p.weekday; blank++) row.append(this.blank());
    for (let day = 1; day <= days; day++) {
      row.append(this.cell("td", String(day), this.active(bits, day - 1)));
      if ((p.weekday - 1 + day) % 7 === 0 || day === days) {
        while (row.children.length < 7) row.append(this.blank());
        body.append(row);
        row = this.el("tr");
      }
    }
    table.append(body);
    return table;
  }

  private blank(): HTMLElement {
    const cell = this.el("td", "tb-calendar__cell tb-calendar__cell--blank");
    cell.setAttribute("aria-hidden", "true");
    return cell;
  }

  /** the week, day and hour views: rows of ticks, with a hour for every row of the week and the day */
  private hourTable(start: Date, view: "week" | "day" | "hour"): HTMLElement {
    const perHour = view === "week" ? 1 : TBCalendar.ticksPerHour(this.options.tickInterval, view === "hour" ? 60 : 900);
    const tick = TBInterval.HOUR / perHour;
    const columns = view === "week" ? 7 : 1;
    const rows = view === "hour" ? 1 : 24;
    const across = perHour;
    const plan: Plan = { start, tick, count: columns * rows * across };
    const bits = this.evaluate(plan);
    const layout = new TBRangeData(start, tick, new TBBits(plan.count), this.zone.name);
    const table = this.table("tb-calendar__" + view);

    const head = this.el("tr");
    if (view !== "hour") head.append(this.cell("th", ""));
    if (view === "week") {
      const p = this.parts(start);
      for (let c = 0; c < 7; c++) head.append(this.cell("th", this.labels.dayOfWeek(this.at(p.year, p.month, p.day + c))));
    } else if (view === "day") {
      for (let k = 0; k < perHour; k++) head.append(this.cell("th", String(k * (60 / perHour))));
    }
    if (view !== "hour") table.append(this.el("thead", "", head));

    const body = this.el("tbody");
    for (let r = 0; r < rows; r++) {
      const tr = this.el("tr");
      const first = r * across;
      if (view !== "hour") tr.append(this.cell("th", this.labels.time(layout.tickStart(first))));
      for (let c = 0; c < (view === "week" ? 7 : across); c++) {
        // a week view reads down the hours of each day, so day c holds ticks 24c to 24c + 23
        const i = view === "week" ? c * 24 + r : first + c;
        const skipped = layout.tickStart(i).getTime() === layout.tickEnd(i).getTime();
        tr.append(skipped ? this.blank() : this.cell("td", "", this.active(bits, i)));
      }
      body.append(tr);
    }
    table.append(body);
    return table;
  }

  /** the number of ticks in an hour. Throws if the interval does not divide an hour */
  private static ticksPerHour(interval: number | undefined, fallback: number): number {
    const tick = interval ?? fallback;
    if (!Number.isInteger(tick) || tick < 1 || tick > TBInterval.HOUR || TBInterval.HOUR % tick !== 0) {
      throw new TBError("tickInterval must be a whole number of seconds that divides an hour");
    }
    return TBInterval.HOUR / tick;
  }
}
