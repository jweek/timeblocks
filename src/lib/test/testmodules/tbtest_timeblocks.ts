import TBTest from "../tbtest";
import { TimeBlocks } from "../../timeblocks";
import { TBInterval } from "../../tbinterval";
import { TBParser } from "../../tbparser";
import { VisitorSchedule } from "../../visitorschedule";

class TBTest_timeblocks {
  static test(): void {
    const module = "TimeBlocks";
    TBTest.runTest(module, "Check 'ALL' schedule.", () => {
      new TimeBlocks("ALL");
    });

    let schedule = "S(0-30, 45, 59)";
    TBTest.runTest(module, "Check S BLOCK:" + schedule, () => {
      const tb = new TimeBlocks(schedule);
      //get a minute of bits
      let inspectDate = new Date(2023, 0, 1);
      let rangeData = tb.getRangeData(inspectDate, TBInterval.S, 60);
      let onCount = rangeData.bits.getOnCount();
      let expectedOnCount = 32;
      if (onCount != expectedOnCount) {
        throw new Error(`Expected ${expectedOnCount} on bits, got ${onCount}`);
      }
    });

    return;
  }

  static testScheduleSpeed(schedule: string, iterationCount = 1000) {
    const start = performance.now();
    let inspectDate = new Date(2023, 0, 1);
    let tb = new TimeBlocks(schedule);

    let parser = new TBParser(tb.tokens);
    let tree = parser.parse();

    let visitorSchedule = new VisitorSchedule(inspectDate, TBInterval.DAY, 365, tb.timeZone);

    console.log("TESTING:", visitorSchedule);
    for (let i = 0; i < iterationCount; i++) {
      let mySchedule = visitorSchedule.visit(tree);
      //the work of one pass is the visit above
    }

    const end = performance.now();
    console.log(
      `Testing schedule speed with "${schedule}" took ${
        end - start
      }ms for ${iterationCount} iterations.`
    );
  }

  // Similarly, add performance tests for other methods

  static runSpeedTests() {
    // Call other tests here
    console.log("Running speed tests for TimeBlocks");
    this.testScheduleSpeed("DM(1,2-4,6,8)", 10000);
  }
}

export { TBTest_timeblocks };
