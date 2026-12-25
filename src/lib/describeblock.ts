import { Token } from "./token";
import { TokenType } from "./tokentype";
import { TBDateLabels } from "./tbdatelabels";
import { DescribeConj } from "./describeconj";
import { DescribeDates } from "./describedates";
import { DescribeDesc } from "./describedesc";
import { DescribeGroup } from "./describegroup";
import { DescribeRepeat } from "./describerepeat";
import { DescribeRuns } from "./describeruns";
import { DescribeTime } from "./describetime";

/** What one block says. */
export class DescribeBlock {
  /**
   * @param type the type of the block token
   * @param args the argument tokens of the block, or the data of an R block
   */
  static of(type: TokenType, args: any, labels: TBDateLabels): DescribeDesc {
    const part = (kind: string, group: DescribeGroup) => DescribeDesc.of(DescribeConj.of(kind, group, labels));
    switch (type) {
      case TokenType.BLOCK_ALL:
        return DescribeDesc.always();
      case TokenType.BLOCK_NONE:
        return DescribeDesc.never();
      case TokenType.BLOCK_DW:
        return part("weekday", DescribeGroup.ofValues(DescribeRuns.expand(args, 1, 7, true)));
      case TokenType.BLOCK_DM:
        return part("monthday", DescribeGroup.ofValues(DescribeRuns.expand(args, 1, 31, true)));
      case TokenType.BLOCK_RDM:
        return part("reverseday", DescribeGroup.ofValues(DescribeRuns.expand(args, 1, 31, true)));
      case TokenType.BLOCK_M:
        return part("month", DescribeGroup.ofValues(DescribeRuns.expand(args, 1, 12, true)));
      case TokenType.BLOCK_Y:
        return part("year", DescribeGroup.ofValues(DescribeRuns.expand(args, undefined, undefined, true)));
      case TokenType.BLOCK_H:
        return part("time", DescribeGroup.ofSpans(DescribeTime.hours(DescribeRuns.expand(args, 0, 23, false))));
      case TokenType.BLOCK_N:
        return part("minute", DescribeGroup.ofValues(DescribeRuns.expand(args, 0, 59, false)));
      case TokenType.BLOCK_S:
        return part("second", DescribeGroup.ofValues(DescribeRuns.expand(args, 0, 59, false)));
      case TokenType.BLOCK_T:
        return part("time", DescribeGroup.ofSpans((args as Token[]).map((arg) => DescribeTime.item(arg))));
      case TokenType.BLOCK_D:
        return part("date", DescribeGroup.ofDates(DescribeDates.entries(args, labels), labels));
      default:
        return part("repeat", DescribeGroup.ofItems([DescribeRepeat.text(args, labels)]));
    }
  }
}
