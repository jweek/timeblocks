import { TBInterval } from "./tbinterval";
import { TBTickStep } from "./tbtickstep";
import { TBZone } from "./tbzone";
import { PointSource } from "./pointsource";
import { TBPointOptions } from "./tbpointoptions";

/*
 * Point queries: the first or last second a schedule is on.
 *
 * The window is cut where the zone's offset changes. Inside one piece every wall second is
 * exactly one instant, so a skipped wall clock never turns up and a repeated one turns up
 * once in each piece. Inside a piece the search goes down through year, month, day, hour,
 * minute and second ticks. A tick is on if any moment in it matches, so a tick that is off
 * is skipped whole, and a tick that is on but holds no match inside the window is skipped
 * after a look.
 */
export class TBPointSearch {
  /** the levels a search goes down through, from years to seconds */
  private static readonly LEVELS = [TBInterval.YEAR, TBInterval.MONTH, 86400, 3600, 60, 1];
  /** the furthest instant, in seconds, that a search reaches. Leaves room for the ticks past the end */
  private static readonly REACH = 8.64e12 - 2 * 366 * 86400;
  /** the offset of a zone at the days a search steps over, which later searches step over again */
  private static readonly offsets = new WeakMap<TBZone, Map<number, number>>();

  /**
   * the first (forward) or last (backward) instant, in seconds, in [lo, hi] that the schedule is on, or null
   */
  static search(
    source: PointSource,
    lo: number,
    hi: number,
    forward: boolean,
    options: TBPointOptions
  ): number | null {
    const zone = TBZone.of(source.timeZone);
    lo = Math.max(lo, -TBPointSearch.REACH);
    hi = Math.min(hi, TBPointSearch.REACH);
    const offsetAt = (instant: number) => zone.wallSeconds(instant * 1000) - instant;
    // the offset at a whole UTC day, from the cache. The zone is read through Intl, which is slow to step a window of years
    let known = TBPointSearch.offsets.get(zone);
    if (!known) TBPointSearch.offsets.set(zone, (known = new Map()));
    const dayOffset = (instant: number) => {
      let off = known!.get(instant);
      if (off === undefined) {
        if (known!.size > 50000) known!.clear();
        known!.set(instant, (off = offsetAt(instant)));
      }
      return off;
    };

    // the last instant from `from` towards `limit` that has the same offset as `from`
    const edge = (from: number, limit: number, off: number): number => {
      const dir = forward ? 1 : -1;
      let same = from;
      let step = 86400;
      while (same !== limit) {
        // a day at a time for a long while, then wider as the transitions are the regular kind
        if (Math.abs(same - from) > 100 * 365 * 86400) step = 30 * 86400;
        // the probes fall on whole UTC days, so that a later search finds them in the cache
        let probe = same + dir * step;
        if (same === from) probe = forward ? (Math.floor(from / 86400) + 1) * 86400 : (Math.ceil(from / 86400) - 1) * 86400;
        let onDay = true;
        if (forward ? probe > limit : probe < limit) {
          probe = limit;
          onDay = false;
        }
        if ((onDay ? dayOffset(probe) : offsetAt(probe)) === off) {
          same = probe;
          continue;
        }
        // the change is between `same` and `probe`
        let other = probe;
        while (Math.abs(other - same) > 1) {
          const mid = same + dir * Math.floor(Math.abs(other - same) / 2);
          if (offsetAt(mid) === off) same = mid;
          else other = mid;
        }
        return same;
      }
      return same;
    };

    // the first or last wall second in [wlo, whi) that is on, with the offset that holds there
    const descend = (wlo: number, whi: number, level: number, off: number): number | null => {
      const step = TBTickStep.of(TBPointSearch.LEVELS[level]);
      const starts: number[] = [wlo];
      while (starts[starts.length - 1] < whi) {
        const last = starts[starts.length - 1];
        starts.push(step.addTo(last));
      }
      const count = starts.length - 1;
      const bits = source.getRangeData(
        new Date((wlo - off) * 1000),
        TBPointSearch.LEVELS[level],
        count,
        { maxSteps: options.maxSteps, maxTicks: Infinity }
      ).bits;
      for (let k = 0; k < count; k++) {
        const i = forward ? k : count - 1 - k;
        if (!bits.get(i)) continue;
        if (level === TBPointSearch.LEVELS.length - 1) return starts[i];
        const found = descend(
          Math.max(starts[i], wlo),
          Math.min(starts[i + 1], whi),
          level + 1,
          off
        );
        if (found !== null) return found;
      }
      return null;
    };

    let cur = forward ? lo : hi;
    while (forward ? cur <= hi : cur >= lo) {
      const off = offsetAt(cur);
      const end = edge(cur, forward ? hi : lo, off);
      const first = Math.min(cur, end) + off;
      const last = Math.max(cur, end) + off;
      const found = descend(first, last + 1, 0, off);
      if (found !== null) return found - off;
      cur = forward ? end + 1 : end - 1;
    }
    return null;
  }
}
