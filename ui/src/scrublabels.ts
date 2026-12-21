import { TBDateLabels, TBInstant, TBInterval, TBZone } from "timeblocks";
import { ScrubColumnKind } from "./scrubcolumnkind";

/** The words on the edges of the scrubber, made with a TBDateLabels. */
export class ScrubLabels {
  private static readonly UNITS = [
    { name: "minute", seconds: 60 },
    { name: "hour", seconds: 3600 },
    { name: "day", seconds: 86400 },
    { name: "month", seconds: TBInterval.MONTH },
    { name: "quarter", seconds: 3 * TBInterval.MONTH },
    { name: "year", seconds: TBInterval.YEAR },
    { name: "decade", seconds: 10 * TBInterval.YEAR },
    { name: "century", seconds: 100 * TBInterval.YEAR },
  ];
  /** a date whose labels are about as long as any */
  private static readonly SAMPLE = new Date(Date.UTC(2023, 8, 28, 23, 59, 59));
  /** the space kept between two labels, in pixels */
  private static readonly SPACE = 12;
  /** months are not all as long as the nominal one, so a unit gets this much of its room */
  private static readonly NOMINAL = 0.9;
  private readonly labels: TBDateLabels;
  private readonly zone: TBZone;

  constructor(labels: TBDateLabels, zone: TBZone) {
    this.labels = labels;
    this.zone = zone;
  }

  /**
   * How coarse the footer labels are, from how much room a column has. A footer label marks the
   * start of a unit (an hour, a day, a month, a quarter, a year, a decade, a century). Tier 0 is the
   * first unit above the column, and each tier is the next unit up. The tier is the first whose
   * labels, one for each unit, fit side by side. It depends on the column and the cell width only,
   * so scrolling never changes which labels are shown.
   *
   * @param interval the seconds one column covers
   * @param cellWidth the width of a column in pixels
   * @param measure the width in pixels of a text
   */
  tier(interval: number, cellWidth: number, measure: (text: string) => number): number {
    const first = ScrubLabels.firstUnit(interval);
    for (let tier = 0; first + tier < ScrubLabels.UNITS.length - 1; tier++) {
      const unit = ScrubLabels.UNITS[first + tier];
      const room = (unit.seconds / interval) * cellWidth * ScrubLabels.NOMINAL;
      if (room >= measure(this.text(unit.name, ScrubLabels.SAMPLE)) + ScrubLabels.SPACE) return tier;
    }
    return ScrubLabels.UNITS.length - 1 - first;
  }

  /**
   * the label under a column of `interval` seconds, from the instant it starts and a tier, or ""
   * when it starts no unit of that tier
   */
  header(interval: number, start: Date, tier: number): string {
    const unit = ScrubLabels.UNITS[Math.min(ScrubLabels.firstUnit(interval) + tier, ScrubLabels.UNITS.length - 1)].name;
    const p = this.zone.wallClock(TBInstant.of(start));
    const zero = (...f: number[]) => f.every((v) => v === 0);
    // a week column starts on a Monday, so it holds the start of a month when the day is 1 to 7
    const monthStart = zero(p.hour, p.minute, p.second) && (interval === TBInterval.WEEK ? p.day <= 7 : p.day === 1);
    let starts = false;
    switch (unit) {
      case "minute": starts = p.second === 0; break;
      case "hour": starts = zero(p.minute, p.second); break;
      case "day": starts = zero(p.hour, p.minute, p.second); break;
      case "month": starts = monthStart; break;
      case "quarter": starts = monthStart && (p.month - 1) % 3 === 0; break;
      case "year": starts = monthStart && p.month === 1; break;
      case "decade": starts = monthStart && p.month === 1 && p.year % 10 === 0; break;
      default: starts = monthStart && p.month === 1 && p.year % 100 === 0;
    }
    return starts ? this.text(unit, start) : "";
  }

  private text(unit: string, at: Date): string {
    switch (unit) {
      case "minute": case "hour": return this.labels.time(at);
      case "day": return this.labels.date(at);
      case "month": case "quarter": return this.labels.monthYear(at);
      default: return this.labels.year(at);
    }
  }

  /** the index in UNITS of the first unit a footer label marks, for a column of `interval` seconds */
  private static firstUnit(interval: number): number {
    if (interval >= TBInterval.YEAR) return 6;
    if (interval >= TBInterval.MONTH) return 5;
    if (interval >= TBInterval.DAY) return 3;
    if (interval >= TBInterval.HOUR) return 2;
    if (interval >= TBInterval.MINUTE) return 1;
    return 0;
  }

  /** the label of a cell in a column, from the instant it starts */
  cell(kind: ScrubColumnKind, start: Date): string {
    const p = this.zone.wallClock(TBInstant.of(start));
    switch (kind) {
      case "hour": return String(p.minute);
      case "day": return String(p.hour);
      case "week": return this.labels.weekdayName(p.weekday, true);
      case "month": return String(p.day);
      default: return this.labels.monthName(p.month, true);
    }
  }
}
