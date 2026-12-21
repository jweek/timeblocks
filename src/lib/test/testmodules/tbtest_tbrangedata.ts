import TBTest from '../tbtest';
import { TBBits } from '../../tbbits';
import { TBRangeData } from '../../tbrangedata';
import { TBInterval } from '../../tbinterval';

class TBTest_tbrangedata {
  private static same(actual: Date, expected: Date, what: string): void {
    if (actual.getTime() !== expected.getTime()) {
      throw new Error(`Expected ${what} to be ${expected.toISOString()}, but was ${actual.toISOString()}`);
    }
  }

  static test() {
    const module = "TBRangeData";
    const zone = "UTC";
    const day = (n: number) => new Date(Date.UTC(2023, 0, 1 + n));
    const daily = (count: number, on: number[]) => {
      const bits = new TBBits(count);
      for (const i of on) bits.setBits(i, i, true);
      return new TBRangeData(day(0), TBInterval.DAY, bits, zone);
    };

    TBTest.runTest(module, "Constructor with valid parameters", () => {
      const bits = new TBBits(30);
      const rangeData = new TBRangeData(day(0), TBInterval.DAY, bits, zone);
      TBTest_tbrangedata.same(rangeData.startDate, day(0), "startDate");
      if (rangeData.tickInterval !== TBInterval.DAY) throw new Error("Wrong tickInterval");
      if (rangeData.bits !== bits) throw new Error("Wrong bits");
      if (rangeData.timeZone !== zone) throw new Error("Wrong timeZone");
    });

    TBTest.runTest(module, "Test getEndDate", () => {
      TBTest_tbrangedata.same(daily(30, []).getEndDate(), day(30), "endDate");
    });

    TBTest.runTest(module, "Testing isActive Method", () => {
      const rangeData = daily(30, [10, 11]);
      if (!rangeData.isActive(day(10), day(20))) throw new Error("isActive should be true over an active range");
      if (rangeData.isActive(day(13), day(20))) throw new Error("isActive should be false over an inactive range");
      if (rangeData.isActive(day(40), day(45))) throw new Error("isActive should be false after the ticks");
      if (!rangeData.isActive(day(-5), day(10))) throw new Error("isActive should ignore the part before the ticks");
      // one date: the tick that holds it
      if (!rangeData.isActive(new Date(day(10).getTime() + 3600000))) throw new Error("isActive of one date should be true inside an active tick");
      if (rangeData.isActive(day(12))) throw new Error("isActive of one date should be false inside an inactive tick");
    });

    TBTest.runTest(module, "Testing getActiveRanges Method", () => {
      // a run, one off tick, a run, and a run that ends on the last tick
      const rangeData = daily(10, [0, 2, 3, 9]);
      const ranges = rangeData.getActiveRanges();
      if (ranges.length !== 3) throw new Error(`Expected 3 ranges, got ${ranges.length}`);
      TBTest_tbrangedata.same(ranges[0].startDate, day(0), "first range start");
      TBTest_tbrangedata.same(ranges[0].endDate, day(1), "first range end");
      TBTest_tbrangedata.same(ranges[1].startDate, day(2), "second range start");
      TBTest_tbrangedata.same(ranges[1].endDate, day(4), "second range end");
      TBTest_tbrangedata.same(ranges[2].startDate, day(9), "last range start");
      TBTest_tbrangedata.same(ranges[2].endDate, day(10), "last range end");
      if (daily(5, []).getActiveRanges().length !== 0) throw new Error("No ticks on should give no ranges");
    });

    TBTest.runTest(module, "Testing tickIndex Method", () => {
      const rangeData = daily(10, []);
      if (rangeData.tickIndex(day(3)) !== 3) throw new Error("tickIndex of a tick start should be that tick");
      if (rangeData.tickIndex(day(-1)) !== -1) throw new Error("tickIndex before the ticks should be -1");
      if (rangeData.tickIndex(day(10)) !== -1) throw new Error("tickIndex after the ticks should be -1");
    });
  }
}

export { TBTest_tbrangedata };
