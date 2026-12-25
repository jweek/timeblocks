/** A span or a point of the day, kept with its ends as written so that touching spans can be joined. */
export class DescribeSpan {
  readonly from: number;
  readonly to: number;
  /** a point in time, such as `9:30`, has no end */
  readonly point: boolean;
  readonly fromText: string;
  readonly toText: string;

  constructor(from: number, to: number, point: boolean, fromText: string, toText: string) {
    this.from = from;
    this.to = to;
    this.point = point;
    this.fromText = fromText;
    this.toText = toText;
  }

  static ofPoint(at: number, text: string): DescribeSpan {
    return new DescribeSpan(at, at, true, text, text);
  }

  /** whether it runs past midnight, such as `22–6`. Those are never joined */
  get wraps(): boolean {
    return !this.point && this.to < this.from;
  }

  get text(): string {
    return this.point ? this.fromText : `${this.fromText}–${this.toText}`;
  }

  /** the spans in order of start, with those that touch or overlap joined and points inside a span dropped */
  static join(spans: DescribeSpan[]): DescribeSpan[] {
    const sorted = spans
      .map((span, index) => ({ span, index }))
      .sort((a, b) => a.span.from - b.span.from || Number(a.span.point) - Number(b.span.point) || a.index - b.index)
      .map((entry) => entry.span);
    const out: DescribeSpan[] = [];
    for (const span of sorted) {
      const last = out[out.length - 1];
      if (last && !last.wraps && !span.wraps && span.from <= (last.point ? last.from : last.to) && (!last.point || span.point)) {
        if (span.point || span.to <= last.to) continue;
        out[out.length - 1] = new DescribeSpan(last.from, span.to, false, last.fromText, span.toText);
      } else {
        out.push(span);
      }
    }
    return out;
  }
}
