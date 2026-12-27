import { LogicalNotNode } from "./logicalnotnode";
import { PointSource } from "./pointsource";
import { TBNode } from "./tbnode";
import { TBRangeData } from "./tbrangedata";
import { TBRangeOptions } from "./tbrangeoptions";
import { VisitorSchedule } from "./visitorschedule";

/** A schedule that is on whenever another is off, for a point search to find where a span ends */
export class TBNegatedSource implements PointSource {
  private readonly tree: TBNode;

  constructor(tree: TBNode, readonly timeZone: string) {
    this.tree = new LogicalNotNode(tree);
  }

  getRangeData(start: Date, tickInterval: number, tickCount: number, options: TBRangeOptions = {}): TBRangeData {
    const maxSteps = options.maxSteps ?? VisitorSchedule.DEFAULT_MAX_STEPS;
    return new VisitorSchedule(start, tickInterval, tickCount, this.timeZone, maxSteps).visit(this.tree);
  }
}
