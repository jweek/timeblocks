import { PointSource } from "./pointsource";
import { TBError } from "./tberror";
import { TBInstant } from "./tbinstant";
import { TBPointOptions } from "./tbpointoptions";
import { TBPointSearch } from "./tbpointsearch";
import { TBSpan } from "./tbspan";

/** Lists spans by alternating a point search for the schedule being on and for it being off */
export class TBSpanSearch {
  /** the first `maxSpans` spans in [from, to), the first one cut at `from` if it is already on */
  static forward(on: PointSource, off: PointSource, from: Date, to: Date, maxSpans: number, options: TBPointOptions): TBSpan[] {
    TBSpanSearch.check(maxSpans);
    const first = TBInstant.of(from).seconds;
    const end = TBInstant.of(to).seconds;
    const spans: TBSpan[] = [];
    let t = first;
    while (t < end && spans.length < maxSpans) {
      const start = TBPointSearch.search(on, t, end - 1, true, options);
      if (start === null) break;
      const stop = start + 1 <= end - 1 ? TBPointSearch.search(off, start + 1, end - 1, true, options) : null;
      spans.push({ startDate: TBSpanSearch.date(start), endDate: stop === null ? null : TBSpanSearch.date(stop) });
      if (stop === null) break;
      t = stop;
    }
    return spans;
  }

  /** the last `maxSpans` spans in [from, to), in time order, the last one cut at `to` if it is still on */
  static backward(on: PointSource, off: PointSource, from: Date, to: Date, maxSpans: number, options: TBPointOptions): TBSpan[] {
    TBSpanSearch.check(maxSpans);
    const first = TBInstant.of(from).seconds;
    const spans: TBSpan[] = [];
    let t = TBInstant.of(to).seconds - 1;
    while (t >= first && spans.length < maxSpans) {
      const last = TBPointSearch.search(on, first, t, false, options);
      if (last === null) break;
      const before = last - 1 >= first ? TBPointSearch.search(off, first, last - 1, false, options) : null;
      spans.push({ startDate: before === null ? null : TBSpanSearch.date(before + 1), endDate: TBSpanSearch.date(last + 1) });
      if (before === null) break;
      t = before;
    }
    return spans.reverse();
  }

  private static check(maxSpans: number): void {
    if (typeof maxSpans !== "number" || !Number.isInteger(maxSpans) || maxSpans < 1) {
      throw new TBError("maxSpans must be a whole number, 1 or more");
    }
  }

  private static date(seconds: number): Date {
    return new Date(seconds * 1000);
  }
}
