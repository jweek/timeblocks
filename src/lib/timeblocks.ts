import { Token } from "./token";
import { TBTokenizer } from "./tbtokenizer";
import { TBParser } from "./tbparser";
import { TBNode } from "./tbnode";
import { VisitorSchedule } from "./visitorschedule";
import { TBRangeData } from "./tbrangedata";
import { VisitorMinBlockInfo } from "./visitorminblockinfo";
import { VisitorAsciiTree } from "./visitorasciitree";
import { TBTokenValidator } from "./tbtokenvalidator";
import { TBError } from "./tberror";
import { TBLimitError } from "./tblimiterror";
import { TBParseError } from "./tbparseerror";
import { TBInterval } from "./tbinterval";
import { TBPointOptions } from "./tbpointoptions";
import { TBOptions } from "./tboptions";
import { TBRangeOptions } from "./tbrangeoptions";
import { TBPointSearch } from "./tbpointsearch";
import { TBNegatedSource } from "./tbnegatedsource";
import { TBSpan } from "./tbspan";
import { TBSpanSearch } from "./tbspansearch";
import { TBInstant } from "./tbinstant";
import { TBTickStep } from "./tbtickstep";
import type { TBWallClock } from "./tbwallclock";
import { TBZone } from "./tbzone";
import { TBDateLabels } from "./tbdatelabels";
import { TBDescriber } from "./tbdescriber";
import type { TBDescribeOptions } from "./tbdescribeoptions";

/**
 * @class TimeBlocks
 * @classdesc A parsed schedule. It never changes. To use another schedule, make another TimeBlocks.
 */
export class TimeBlocks {
  /** how many ticks a query may have unless the caller says otherwise */
  static readonly DEFAULT_MAX_TICKS = 1000000;

  /** the schedule text as it was given */
  readonly schedule: string;
  readonly tokens: Token[];
  readonly tree: TBNode;
  /** the zone the schedule is read in */
  readonly timeZone: string;
  private readonly zone: TBZone;

  /**
   * @constructor
   * @param {string} schedule - the schedule text to parse
   * @param {TBOptions} [options] - `timeZone` is the zone the schedule is read in
   * @throws {TBParseError} if the schedule is not valid. The message says what is wrong and where.
   * @throws {TBError} if the time zone is not known
   * @example let tb = new TimeBlocks("DW(mon-fri) AND H(9-17)", { timeZone: "America/New_York" });
   */
  constructor(schedule: string, options: TBOptions = {}) {
    this.zone = TBZone.of(options.timeZone ?? undefined);
    this.timeZone = this.zone.name;
    this.schedule = schedule;
    let tokens: Token[] = [];
    let tree: TBNode;
    try {
      tokens = TBTokenizer.tokenize(schedule.toUpperCase());
      const error = TBTokenValidator.validate(tokens);
      if (error) throw new TBError(error);
      tree = TBParser.getTree(tokens);
    } catch (error) {
      // a problem with no position of its own points at the last token, or at the start
      const last = tokens[tokens.length - 1]?.tokenPos;
      throw TBParseError.fromError(error, {
        row: last?.row ?? 1,
        colStart: last?.colStart ?? 1,
        colEnd: last?.colEnd ?? 1,
      });
    }
    this.tokens = tokens;
    this.tree = tree;
    new VisitorMinBlockInfo().visit(this.tree);
  }

  /**
   * get schedule data for the given range
   * @param {Date} startDate - the instant tick 0 starts at. Its wall clock in the zone is not rounded
   * @param {number} tickInterval - the seconds in a tick. Any whole number of seconds, 1 or more
   * @param {number} tickCount - the number of ticks, 1 or more
   * @param {TBRangeOptions} [options] `maxSteps` and `maxTicks` limit the work a query may do. a query over a limit throws a TBLimitError
   * @returns {TBRangeData} schedule data for the given range
   */
  getRangeData(
    startDate: Date,
    tickInterval: number,
    tickCount: number,
    options: TBRangeOptions = {}
  ): TBRangeData {
    const start = TBInstant.of(startDate).toDate();
    TBTickStep.of(tickInterval);
    if (!Number.isInteger(tickCount) || tickCount < 1) {
      throw new TBError("tickCount must be a whole number, 1 or more");
    }
    const maxTicks = options.maxTicks ?? TimeBlocks.DEFAULT_MAX_TICKS;
    if (tickCount > maxTicks) {
      throw new TBLimitError(
        `A query may have at most ${maxTicks} ticks, and this one has ${tickCount}.`,
        maxTicks
      );
    }
    const visitor = new VisitorSchedule(
      start,
      tickInterval,
      tickCount,
      this.timeZone,
      options.maxSteps ?? VisitorSchedule.DEFAULT_MAX_STEPS
    );
    return visitor.visit(this.tree);
  }

  /**
   * true if the schedule is on at the instant. An instant is on when the second of its wall clock in the zone matches
   * @param {Date} instant - milliseconds are dropped
   */
  isActive(instant: Date): boolean {
    return this.getRangeData(TBInstant.of(instant).toDate(), 1, 1).bits.get(0);
  }

  /**
   * the earliest instant after `after` at which the schedule is on, no later than `after` plus `within` seconds
   * @param {Date} after - milliseconds are dropped. The result is a later second
   * @param {number} [within] - whole seconds, 1 or more. Defaults to TBInterval.MAX
   * @param {TBPointOptions} [options] - `maxSteps` as in getRangeData
   * @returns {Date | null} null if the schedule is never on in the window
   */
  next(after: Date, within: number = TBInterval.MAX, options: TBPointOptions = {}): Date | null {
    const from = TBInstant.of(after).seconds;
    const found = TBPointSearch.search(this, from + 1, from + this.checkWithin(within), true, options);
    return found === null ? null : new Date(found * 1000);
  }

  /**
   * the latest instant before `before` at which the schedule is on, no earlier than `before` minus `within` seconds
   * @param {Date} before - milliseconds are dropped. The result is an earlier second
   * @param {number} [within] - whole seconds, 1 or more. Defaults to TBInterval.MAX
   * @param {TBPointOptions} [options] - `maxSteps` as in getRangeData
   * @returns {Date | null} null if the schedule is never on in the window
   */
  prev(before: Date, within: number = TBInterval.MAX, options: TBPointOptions = {}): Date | null {
    const from = TBInstant.of(before).seconds;
    const found = TBPointSearch.search(this, from - this.checkWithin(within), from - 1, false, options);
    return found === null ? null : new Date(found * 1000);
  }

  /**
   * the stretches the schedule is on between `from` and `to`, from the earliest. They are real
   * time: a skipped hour is in none, and a repeated hour can be in two
   * @param {Date} from - milliseconds are dropped
   * @param {Date} to - milliseconds are dropped. The window ends before it
   * @param {number} maxSpans - the most to list, 1 or more
   * @param {TBPointOptions} [options] - `maxSteps` as in getRangeData, for each search
   */
  spans(from: Date, to: Date, maxSpans: number, options: TBPointOptions = {}): TBSpan[] {
    return TBSpanSearch.forward(this, new TBNegatedSource(this.tree, this.timeZone), from, to, maxSpans, options);
  }

  /** as spans, but the last `maxSpans` of the window, still listed from the earliest */
  spansBack(from: Date, to: Date, maxSpans: number, options: TBPointOptions = {}): TBSpan[] {
    return TBSpanSearch.backward(this, new TBNegatedSource(this.tree, this.timeZone), from, to, maxSpans, options);
  }

  private checkWithin(within: number): number {
    if (typeof within !== "number" || !Number.isInteger(within) || within < 1) {
      throw new TBError("within must be a whole number of seconds, 1 or more");
    }
    return within;
  }

  /** text for dates and times in this schedule's zone */
  labels(): TBDateLabels {
    return new TBDateLabels(this.zone);
  }

  /**
   * the year, month (1-12), day, hour, minute, second and weekday (1 Mon to 7 Sun) an instant has in the zone
   */
  wallClock(instant: Date): TBWallClock {
    return this.zone.wallClock(TBInstant.of(instant));
  }

  /**
   * the instant a wall clock shows in the zone. a time the clocks skipped is moved forward by the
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
  ): Date {
    return this.zone.toInstant(year, month, day, hour, minute, second).toDate();
  }

  /**
   * a short English description of the schedule, such as "Mon–Fri 9–17 except 12–13". It never throws:
   * what it cannot describe comes back as the schedule text without comments
   * @param {TBDescribeOptions} [options] - `locale` is the locale of month and weekday names
   */
  describe(options: TBDescribeOptions = {}): string {
    try {
      const tokens = TBTokenizer.tokenize(this.schedule.toUpperCase(), false);
      return TBDescriber.describe(tokens, new TBDateLabels("UTC", options.locale ?? "en-US"));
    } catch {
      return TBDescriber.plain(this.schedule);
    }
  }

  /** a short alphanumeric hash of a string */
  private hashOf(text: string): string {
    let hash = 5481;
    for (let i = 0; i < text.length; i++) {
      hash = (hash * 33) ^ text.charCodeAt(i);
    }
    return (hash >>> 0).toString(36);
  }

  /**
   * Get additional schedule info
   *
   * @returns An object with the following properties:
   * - `asciiTree`: string - ASCII representation of the AST.
   * - `parseHash`: string - hash of the ASCII tree, used as a unique identifier for the schedule.
   */
  getScheduleInfo(): ScheduleInfo {
    const asciiTree = new VisitorAsciiTree().visit(this.tree);
    return { asciiTree, parseHash: this.hashOf(asciiTree) };
  }
}

type ScheduleInfo = {
  parseHash: string;
  asciiTree: string;
};
