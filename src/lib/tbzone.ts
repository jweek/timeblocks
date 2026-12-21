import { TBError } from "./tberror";
import { TBInstant } from "./tbinstant";
import type { TBWallClock } from "./tbwallclock";

/**
 * @class TBZone
 * @classdesc One IANA time zone. It is the only place that reads the machine's zone or does zone math. TBDateLabels calls Intl only to word dates.
 *
 * Its two basic moves are `wallSeconds`, an instant to the wall clock of the zone in "wall seconds",
 * and `instantMs`, a wall clock back to an instant. Both work on plain numbers, because the
 * evaluator calls them in its loops.
 * @example let zone = TBZone.of("America/New_York");
 */
export class TBZone {
  private static readonly DAY_MS = 86400000;
  private static readonly zones = new Map<string, TBZone>();

  readonly name: string;
  private readonly formatter: Intl.DateTimeFormat;

  private constructor(name: string, formatter: Intl.DateTimeFormat) {
    this.name = name;
    this.formatter = formatter;
  }

  /**
   * the zone with this name. A name used before gives the same zone back
   * @param name - an IANA name. Without one, the zone of the machine
   * @throws {TBError} if the zone is not known
   */
  static of(name: unknown = TBZone.machineName()): TBZone {
    if (typeof name === "string") {
      const known = TBZone.zones.get(name);
      if (known) return known;
      try {
        const formatter = new Intl.DateTimeFormat("en-US", {
          timeZone: name,
          hourCycle: "h23",
          year: "numeric",
          month: "numeric",
          day: "numeric",
          hour: "numeric",
          minute: "numeric",
          second: "numeric",
        });
        const zone = new TBZone(name, formatter);
        TBZone.zones.set(name, zone);
        return zone;
      } catch {
        // falls through to the error
      }
    }
    throw new TBError("Unknown time zone: " + name);
  }

  /** the zone of the machine */
  static machine(): TBZone {
    return TBZone.of(TBZone.machineName());
  }

  private static machineName(): string {
    return Intl.DateTimeFormat().resolvedOptions().timeZone;
  }

  /** the wall clock of an instant, in wall seconds: the clock read as if it were UTC */
  wallSeconds(ms: number): number {
    const field: Record<string, number> = {};
    for (const part of this.formatter.formatToParts(ms)) {
      if (part.type !== "literal") field[part.type] = Number(part.value);
    }
    return (
      Date.UTC(field.year, field.month - 1, field.day, field.hour, field.minute, field.second) /
      1000
    );
  }

  /**
   * the instant, in milliseconds, that shows the given wall seconds in this zone.
   * a wall clock that was skipped is moved forward by the length of the skip.
   * a wall clock that happens twice gives the earlier instant.
   * with `clamp`, a skipped wall clock gives the instant the clocks jump instead, so the ticks
   * over a skip start and end together
   */
  instantMs(wall: number, clamp: boolean = false): number {
    const w = wall * 1000;
    if (!(Math.abs(w) <= TBInstant.MAX_MS)) throw new TBError("Date out of range");
    const day = TBZone.DAY_MS;
    const offset = (ms: number) => this.wallSeconds(ms) * 1000 - Math.floor(ms / 1000) * 1000;
    const early = w - offset(w - day);
    const late = w - offset(w + day);
    const shows = (ms: number) => this.wallSeconds(ms) === wall;
    const earlyOk = shows(early);
    const lateOk = late !== early && shows(late);
    if (earlyOk && lateOk) return Math.min(early, late);
    if (lateOk) return late;
    if (clamp && !earlyOk && early !== late) {
      // skipped: find the first instant the clocks show the later offset
      let lo = Math.min(early, late);
      let hi = Math.max(early, late);
      const after = offset(hi);
      while (hi - lo > 1000) {
        const mid = Math.floor((lo + hi) / 2000) * 1000;
        if (offset(mid) === after) hi = mid;
        else lo = mid;
      }
      return hi;
    }
    return early;
  }

  /** the year, month, day, hour, minute, second and weekday an instant has in this zone */
  wallClock(instant: TBInstant): TBWallClock {
    const d = new Date(this.wallSeconds(instant.ms) * 1000);
    return {
      year: d.getUTCFullYear(),
      month: d.getUTCMonth() + 1,
      day: d.getUTCDate(),
      hour: d.getUTCHours(),
      minute: d.getUTCMinutes(),
      second: d.getUTCSeconds(),
      weekday: d.getUTCDay() || 7,
    };
  }

  /**
   * the instant a wall clock shows in this zone. a time the clocks skipped is moved forward by the
   * length of the skip. a time that happens twice gives the earlier instant
   * @throws {TBError} if a field is out of range
   */
  toInstant(
    year: number,
    month: number,
    day: number,
    hour: number = 0,
    minute: number = 0,
    second: number = 0
  ): TBInstant {
    const ms = Date.UTC(year, month - 1, day, hour, minute, second);
    const back = new Date(ms);
    if (
      ![year, month, day, hour, minute, second].every(Number.isInteger) ||
      hour < 0 || hour > 23 || minute < 0 || minute > 59 || second < 0 || second > 59 ||
      back.getUTCFullYear() !== year ||
      back.getUTCMonth() !== month - 1 ||
      back.getUTCDate() !== day
    ) {
      throw new TBError("Date fields out of range");
    }
    return TBInstant.ofMs(this.instantMs(ms / 1000));
  }
}
