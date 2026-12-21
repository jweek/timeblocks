import TBTest from '../tbtest';
import { TBBits } from '../../tbbits';
import { VisitorSchedule } from '../../visitorschedule';
import { TimeBlocks } from '../../timeblocks';
import { TBInterval } from '../../tbinterval';
import { TBParser } from "../../tbparser";
import { TBRangeData } from '../../tbrangedata';


class TBTest_visitorschedule {
  static test(): void {

  }

  static testScheduleSpeed(schedule: string, iterationCount: number = 1000): void {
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
    console.log(`Testing schedule speed with "${schedule}" took ${end - start}ms for ${iterationCount} iterations.`);
  }

  // Similarly, add performance tests for other methods

  static runSpeedTests(): void {
    // Call other tests here
    console.log("Running speed tests for VisitorSchedule");   
    this.testScheduleSpeed("DM(1,2-4,6,8)", 10000);
  }

}

export { TBTest_visitorschedule };