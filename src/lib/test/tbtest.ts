import { TBTest_tbbits } from "./testmodules/tbtest_tbbits";
import { TBTest_tbrangedata } from "./testmodules/tbtest_tbrangedata";
import { TBTest_timeblocks } from "./testmodules/tbtest_timeblocks";

/** the development test runner. It is only in the development bundle */
export default class TBTest {
  static totalTests: number = 0;
  static passedTests: number = 0;
  static failedTests: number = 0;
  static testResults: {
    testModule: string;
    testName: string;
    status: string;
    error?: string;
  }[] = [];

  static runTest(testModule: string, testName: string, testFunc: Function): void {
    try {
      testFunc();
      TBTest.passedTests++;
      TBTest.testResults.push({ testModule, testName, status: "PASSED" });
    } catch (error: any) {
      TBTest.failedTests++;
      TBTest.testResults.push({
        testModule,
        testName,
        status: "FAILED",
        error: error.message,
      });
    }
    TBTest.totalTests++;
  }

  /**
   * Outputs the test results.
   */
  static report() {
    console.log("Test Results:");
    for (const result of TBTest.testResults) {
      if (result.status === "FAILED") {
        console.log(
          `- ${result.testModule}:${result.testName}: ${result.status}. Error: ${result.error}`
        );
      } else {
        console.log(
          `- ${result.testModule}:${result.testName}: ${result.status}`
        );
      }
    }
    console.log(
      `Total Tests: ${TBTest.totalTests}, Passed: ${TBTest.passedTests}, Failed: ${TBTest.failedTests}`
    );
  }

  static test() {
    console.log("Running tests...");
    TBTest_tbbits.test();
    TBTest_tbrangedata.test();
    TBTest_timeblocks.test();
    TBTest.report();
    if (TBTest.failedTests > 0) {
      console.log("Some tests failed!");
    }
  }
}
