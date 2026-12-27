import { TBBits } from "./tbbits";
import { TBError } from "./tberror";
import { TBInstant } from "./tbinstant";
import { TBTickStep } from "./tbtickstep";
import { TBZone } from "./tbzone";
//NOTE: classes included here are also part of the tb-worker-messenger bundle

/**
 * @class TBRangeData
 * @classdesc TBRangeData represents activity data for a run of ticks: a start, a tick interval in seconds, a time zone and one bit per tick.
 * Ticks are laid out on the wall clock of the zone. Every date it takes or gives is a Date.
 * @example let rangeData = new TBRangeData(new Date(2019, 0, 1), TBInterval.DAY, new TBBits(365));
 */
export class TBRangeData {
  private _startMs: number;
  private _tickInterval: number;
  private _bits: TBBits;
  private _zone: TBZone;
  private _step: TBTickStep;
  private _startWall: number;
  // the wall clock start of every tick, and the end of the last one. only kept for ticks of months or years
  private _walls: number[] | null = null;

  constructor(
    startDate: Date,
    tickInterval: number,
    bits: TBBits,
    timeZone: string = TBZone.machine().name
  ) {
    if (!(bits instanceof TBBits)) {
      throw new TBError("bits must be an instance of TBBits");
    }
    this._startMs = TBInstant.of(startDate).ms;
    this._step = TBTickStep.of(tickInterval);
    this._tickInterval = tickInterval;
    this._bits = bits;
    this._zone = TBZone.of(timeZone);
    this._startWall = this._zone.wallSeconds(this._startMs);
  }

  /** the zone the ticks are on */
  get timeZone(): string {
    return this._zone.name;
  }

  /** the start of the first tick */
  get startDate(): Date {
    return new Date(this._startMs);
  }

  /** the seconds between ticks */
  get tickInterval(): number {
    return this._tickInterval;
  }

  /** one bit per tick, on if the schedule is active at any moment in the tick */
  get bits(): TBBits {
    return this._bits;
  }

  /** the number of ticks */
  getTickCount(): number {
    return this._bits.size;
  }

  /** the wall clock start of tick i, where i is the tick count for the end of the last tick */
  private wallAt(i: number): number {
    if (!this._step.months) return this._startWall + i * this._step.seconds;
    if (!this._walls) {
      this._walls = [this._startWall];
      for (let k = 0; k < this._bits.size; k++) {
        this._walls.push(this._step.addTo(this._walls[k]));
      }
    }
    return this._walls[i];
  }

  private checkTick(i: number): number {
    if (!Number.isInteger(i) || i < 0 || i >= this._bits.size) {
      throw new TBError(`Tick ${i} is outside the ${this._bits.size} ticks`);
    }
    return i;
  }

  /** the instant tick i starts. a tick over a skipped time starts and ends together */
  tickStart(i: number): Date {
    return new Date(this._zone.instantMs(this.wallAt(this.checkTick(i)), true));
  }

  /** the instant tick i ends, which is where the next one starts */
  tickEnd(i: number): Date {
    return new Date(this._zone.instantMs(this.wallAt(this.checkTick(i) + 1), true));
  }

  /** the end of the last tick, or the start when there are no ticks */
  getEndDate(): Date {
    return this._bits.size > 0 ? this.tickEnd(this._bits.size - 1) : this.startDate;
  }

  /**
   * the tick a wall clock falls in: -1 before the first tick, the tick count after the last
   */
  private indexOfWall(wall: number): number {
    const count = this._bits.size;
    if (wall < this.wallAt(0)) return -1;
    if (wall >= this.wallAt(count)) return count;
    if (!this._step.months) {
      return Math.floor((wall - this._startWall) / this._step.seconds);
    }
    // the last tick that starts at or before the wall clock
    let lo = 0;
    let hi = count - 1;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (this.wallAt(mid) <= wall) lo = mid;
      else hi = mid - 1;
    }
    return lo;
  }

  /**
   * the tick that holds an instant, found from its wall clock in the zone
   * @returns the tick, or -1 if the instant is outside the ticks
   */
  tickIndex(instant: Date): number {
    const index = this.indexOfWall(this._zone.wallSeconds(TBInstant.of(instant).ms));
    return index >= 0 && index < this._bits.size ? index : -1;
  }

  /**
   * true if any tick from the one holding `from` to the one holding `to` is on.
   * the parts outside the ticks are ignored. if the clocks go back, so that the tick
   * of `to` comes before the tick of `from`, the ticks between them are checked
   */
  isActive(from: Date, to: Date = from): boolean {
    const fromMs = TBInstant.of(from).ms;
    const toMsValue = TBInstant.of(to).ms;
    if (fromMs > toMsValue) {
      throw new TBError("from must not be after to");
    }
    const a = this.indexOfWall(this._zone.wallSeconds(fromMs));
    const b = this.indexOfWall(this._zone.wallSeconds(toMsValue));
    const count = this._bits.size;
    const first = Math.max(Math.min(a, b), 0);
    const last = Math.min(Math.max(a, b), count - 1);
    if (Math.max(a, b) < 0 || Math.min(a, b) >= count) return false;
    for (let i = first; i <= last; i++) {
      if (this._bits.get(i)) return true;
    }
    return false;
  }

  /**
   * each run of ticks that are on, from the start of its first tick to the end of its last.
   * a run over a time the clocks skipped takes no time, and is left out
   */
  getActiveRanges(): { startDate: Date; endDate: Date }[] {
    const ranges: { startDate: Date; endDate: Date }[] = [];
    let runStart = -1;
    for (let i = 0; i <= this._bits.size; i++) {
      const on = i < this._bits.size && this._bits.get(i);
      if (on && runStart < 0) {
        runStart = i;
      } else if (!on && runStart >= 0) {
        const range = { startDate: this.tickStart(runStart), endDate: this.tickEnd(i - 1) };
        if (range.startDate.getTime() < range.endDate.getTime()) ranges.push(range);
        runStart = -1;
      }
    }
    return ranges;
  }

  toString() {
    let str = " Properties:\n";
    str += `- startDate: ${this.startDate.toISOString()}\n`;
    str += `- timeZone: ${this._zone.name}\n`;
    str += `- tickInterval: ${this._tickInterval}\n`;
    str += `- endDate(): ${this.getEndDate().toISOString()}\n`;
    str += `- bits: ${this._bits.toString()}\n`;
    return str;
  }

  /**
   * deep copy of this TBRangeData object
   * @returns a clone of this TBRangeData
   */
  clone() {
    return new TBRangeData(
      this.startDate,
      this._tickInterval,
      this._bits.clone(),
      this._zone.name
    );
  }
}
