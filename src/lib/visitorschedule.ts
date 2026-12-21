import { Source } from "./source";
import { Not } from "./not";
import { Combine } from "./combine";
import { StepBudget } from "./stepbudget";
import { Compiler } from "./compiler";
import { TBNode } from "./tbnode";
import { TBBits } from "./tbbits";
import { TBRangeData } from "./tbrangedata";
import { TBTickStep } from "./tbtickstep";
import { TBZone } from "./tbzone";


// ---- compositing ----

/** any and all are only meaningful for ticks that are not unsure */
type Layer = { any: Uint32Array; all: Uint32Array; unsure: Uint32Array };

/**
 * Visitor for evaluating a schedule Abstract Syntax Tree (AST)
 * @returns a TBRangeData object representing the activity for the given range
 */
export class VisitorSchedule {
  /** how many steps a query may take unless the caller says otherwise */
  static readonly DEFAULT_MAX_STEPS = 5000000;
  private static readonly compiled = new WeakMap<TBNode, Source>();

  startDate: Date;
  tickInterval: number;
  tickCount: number;
  zone: TBZone;
  private starts: number[] = [];
  private ends: number[] = [];

  /**
   * @param maxSteps how many steps the query may take before it fails with a
   * TBLimitError. Infinity means no limit
   */
  constructor(
    startDate: Date,
    tickInterval: number,
    tickCount: number,
    zone: string,
    readonly maxSteps: number = VisitorSchedule.DEFAULT_MAX_STEPS
  ) {
    this.startDate = startDate;
    this.tickInterval = tickInterval;
    this.tickCount = tickCount;
    this.zone = TBZone.of(zone);
  }

  visit(node: TBNode): TBRangeData {
    StepBudget.start(this.maxSteps);
    try {
      return this.evaluate(node);
    } finally {
      StepBudget.end();
    }
  }

  private evaluate(node: TBNode): TBRangeData {
    let root = VisitorSchedule.compiled.get(node);
    if (!root) VisitorSchedule.compiled.set(node, (root = Compiler.compile(node)));
    this.findTicks();

    const layer = this.layer(root);
    const bits = new TBBits(this.tickCount);
    for (let i = 0; i < this.tickCount; i++) {
      const word = i >>> 5;
      const mask = 1 << (i & 31);
      const active =
        layer.unsure[word] & mask
          ? root.next(this.starts[i], true, this.ends[i]) < this.ends[i]
          : (layer.any[word] & mask) !== 0;
      if (active) bits.bits[word] |= mask;
    }
    return new TBRangeData(this.startDate, this.tickInterval, bits, this.zone.name);
  }

  /** the wall clock start and end of every tick */
  private findTicks(): void {
    const step = TBTickStep.of(this.tickInterval);
    // tick 0 starts at the wall clock of the start. a month or a year varies in length,
    // so those step the calendar. anything else is the same number of seconds each time
    let start = this.zone.wallSeconds(this.startDate.getTime());
    for (let i = 0; i < this.tickCount; i++) {
      const following = step.addTo(start);
      this.starts.push(start);
      this.ends.push(following);
      start = following;
    }
  }

  private layer(source: Source): Layer {
    const words = Math.ceil(this.tickCount / 32);
    const layer = {
      any: new Uint32Array(words),
      all: new Uint32Array(words),
      unsure: new Uint32Array(words),
    };

    if (source instanceof Not) {
      const child = this.layer(source.child);
      for (let w = 0; w < words; w++) {
        layer.any[w] = ~child.all[w];
        layer.all[w] = ~child.any[w];
      }
      layer.unsure = child.unsure;
    } else if (source instanceof Combine) {
      const [first, ...others] = source.children.map((c) => this.layer(c));
      for (const other of others) {
        for (let w = 0; w < words; w++) {
          // two parts that each cover some of a tick may or may not meet
          const partial =
            first.any[w] & ~first.all[w] & other.any[w] & ~other.all[w];
          let unsure = first.unsure[w] | other.unsure[w] | partial;
          // one side can settle it: off for an AND, on throughout for an OR
          unsure &= source.isAnd
            ? ~(~first.any[w] & ~first.unsure[w]) &
              ~(~other.any[w] & ~other.unsure[w])
            : ~(first.all[w] & ~first.unsure[w]) &
              ~(other.all[w] & ~other.unsure[w]);
          if (source.isAnd) {
            first.any[w] &= other.any[w];
            first.all[w] &= other.all[w];
          } else {
            first.any[w] |= other.any[w];
            first.all[w] |= other.all[w];
          }
          first.unsure[w] = unsure;
        }
      }
      return first;
    } else {
      this.fillFromSource(source, layer);
    }
    return layer;
  }

  /**
   * Sets which ticks a single source is on in, at some moment (any) and the
   * whole way through (all). A source that stays on, or off, for many ticks in
   * a row is asked once for the whole stretch, not once per tick
   */
  private fillFromSource(source: Source, layer: Layer): void {
    const last = this.ends[this.tickCount - 1];
    const setTicks = (bits: Uint32Array, from: number, to: number) => {
      for (let i = from; i < to; i++) bits[i >>> 5] |= 1 << (i & 31);
    };
    // the first tick that ends after the moment, from tick i on
    const skipTo = (i: number, moment: number) => {
      while (i < this.tickCount && this.ends[i] <= moment) i++;
      return i;
    };

    let i = 0;
    while (i < this.tickCount) {
      const start = this.starts[i];
      const onAt = source.next(start, true, last);
      const offAt = source.next(start, false, last);
      if (onAt === start) {
        // on now: every tick that ends before it goes off is on all the way through
        const next = skipTo(i, offAt);
        if (next > i) {
          setTicks(layer.any, i, next);
          setTicks(layer.all, i, next);
          i = next;
        } else {
          setTicks(layer.any, i, ++i); // it goes off inside this tick
        }
      } else {
        // off now: every tick that ends before it comes on is off all the way through
        const next = skipTo(i, onAt);
        if (next > i) i = next;
        else setTicks(layer.any, i, ++i); // it comes on inside this tick
      }
    }
  }
}
