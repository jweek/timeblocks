import { Source } from "./source";
import { Periodic } from "./periodic";
import { Duration } from "./duration";
import { Modular } from "./modular";
import { Pattern } from "./pattern";
import { StepBudget } from "./stepbudget";
import { TBInterval } from "./tbinterval";

/**
 * R block: occurrences at anchor + k * interval. A start without a date repeats
 * every day, and one without a year every year, each from its own anchor.
 */
export class Repeat implements Source {
  private every: Duration;
  private lasts: Duration;
  private count: number;
  private timeOfDay: number;
  private date: DateParts;
  private period: "day" | "year" | null;
  private always: boolean;
  /** each occurrence lasts until the next one has started or later */
  private joined: boolean;

  constructor(args: BlockRArgObj) {
    this.every = Duration.of(args.interval.value, args.interval.units);
    this.lasts = Duration.of(args.duration.value, args.duration.units);
    this.count = args.count;
    const [h = 0, n = 0, s = 0] = (args.start.time || "0")
      .split(":")
      .map(Number);
    this.timeOfDay = h * 3600 + n * 60 + s;
    this.date = args.start.date;
    const { y, m, d } = this.date;
    this.period =
      y !== null ? null : m === null && d === null ? "day" : "year";
    this.joined = this.every.joins(this.lasts);
    // without a fixed start date the pattern starts over each day or year, which
    // can leave a gap before the next start
    this.always =
      (!this.count && this.joined && this.period === null) ||
      // a start every day that lasts a day or more runs into the next one
      (this.period === "day" && (this.lasts.months > 0 || this.lasts.seconds >= TBInterval.DAY));
  }

  /** on at every moment, so it needs no working out */
  isAlways(): boolean {
    return this.always;
  }

  /**
   * the occurrences as start = origin + k * every, each lasting a fixed number
   * of seconds, when that is all there is to them. null for month and year
   * spans and for repeats that start over every year or each day unevenly
   */
  periodic(): Periodic | null {
    const { every, lasts } = this;
    if (every.months || lasts.months) return null;
    if (lasts.seconds <= 0 || lasts.seconds >= every.seconds) return null;
    let origin: number;
    if (this.period === null) origin = this.anchor(0);
    else if (this.period === "day" && !this.count && TBInterval.DAY % every.seconds === 0)
      origin = this.timeOfDay;
    else return null;
    return {
      origin,
      every: every.seconds,
      lasts: lasts.seconds,
      first: this.count ? this.firstK() : null,
      last: this.count ? this.lastK() : null,
    };
  }

  /** the first and last occurrence numbers a count allows. the start is number 0 */
  private firstK(): number {
    return this.count > 0 ? 0 : this.count + 1;
  }
  private lastK(): number {
    return this.count > 0 ? this.count - 1 : 0;
  }

  /** the repeat as a pattern, when it is periodic and has no count */
  pattern(): Pattern | null {
    const p = this.periodic();
    if (!p || p.first !== null) return null;
    return Pattern.make(p.every, [{ start: Modular.mod(p.origin, p.every), length: p.lasts }]);
  }

  private periodOf(t: number): number {
    if (this.period === "year") return new Date(t * 1000).getUTCFullYear();
    return Math.floor(t / TBInterval.DAY);
  }

  private periodStart(p: number): number {
    return this.period === "year" ? Date.UTC(p, 0, 1) / 1000 : p * TBInterval.DAY;
  }

  private anchor(p: number): number {
    if (this.period === "day") return p * TBInterval.DAY + this.timeOfDay;
    const year = this.period === "year" ? p : this.date.y!;
    return (
      Date.UTC(year, (this.date.m ?? 1) - 1, this.date.d ?? 1) / 1000 +
      this.timeOfDay
    );
  }

  /**
   * when occurrence k ends. month ends are counted from the anchor, so that a
   * start on the 31st does not leave gaps after shorter months
   */
  private endOf(anchor: number, k: number): number {
    if (this.every.months && this.lasts.months) {
      const months = this.every.months * k + this.lasts.months;
      return new Duration(0, months).add(anchor, 1);
    }
    return this.lasts.add(this.every.add(anchor, k), 1);
  }

  /** the last k whose occurrence starts at or before t */
  private lastAt(anchor: number, t: number): number {
    let k = Math.floor((t - anchor) / this.every.length);
    if (this.every.months) {
      while (this.every.add(anchor, k) > t) k--;
      while (this.every.add(anchor, k + 1) <= t) k++;
    }
    return k;
  }

  /** the occurrences that start in period p (all of them without a period) */
  private bounds(p: number): [number, number, number] {
    const anchor = this.anchor(p);
    let from = this.count ? this.firstK() : -Infinity;
    let to = this.count ? this.lastK() : Infinity;
    if (this.period) {
      from = Math.max(from, this.lastAt(anchor, this.periodStart(p) - 1) + 1);
      to = Math.min(to, this.lastAt(anchor, this.periodStart(p + 1) - 1));
    }
    return [anchor, from, to];
  }

  /** when the occurrences covering t end, or t if none does */
  private coveredUntil(t: number): number {
    let until = t;
    const current = this.period ? this.periodOf(t) : 0;
    // earlier periods can run on into this one
    const periodLength = this.period === "year" ? 365 * TBInterval.DAY : TBInterval.DAY;
    const back = this.period
      ? Math.ceil(this.lasts.length / periodLength)
      : 0;
    for (let p = current - back; p <= current; p++) {
      const [anchor, from, to] = this.bounds(p);
      const k = Math.min(this.lastAt(anchor, t), to);
      if (this.joined && k >= from && Number.isFinite(to)) {
        // each one runs into the next, so it lasts until the last one ends
        if (this.endOf(anchor, k) > t) until = Math.max(until, this.endOf(anchor, to));
        continue;
      }
      // month lengths vary, so the one before may reach further
      for (let i = Math.max(from, k - 1); i <= k; i++) {
        const end = this.endOf(anchor, i);
        if (end > until) until = end;
      }
    }
    return until;
  }

  private nextStart(t: number): number {
    const current = this.period ? this.periodOf(t) : 0;
    for (let p = current; p <= current + (this.period ? 2 : 0); p++) {
      const [anchor, from, to] = this.bounds(p);
      const k = Math.max(this.lastAt(anchor, t) + 1, from);
      if (k <= to) return this.every.add(anchor, k);
    }
    return Infinity;
  }

  next(t: number, want: boolean, limit: number): number {
    if (this.always) return want ? t : Infinity;
    if (want) return this.coveredUntil(t) > t ? t : this.nextStart(t);
    let at = t;
    while (at < limit) {
      StepBudget.step();
      const until = this.coveredUntil(at);
      if (until === at) break;
      at = until;
    }
    return at;
  }
}
