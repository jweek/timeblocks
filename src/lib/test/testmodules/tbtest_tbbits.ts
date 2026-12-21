import TBTest from '../tbtest';
import { TBBits } from '../../tbbits';

class TBTest_tbbits {
  static test() {
    const module = "TBBits";
    console.log("Running TBBits tests...");
    TBTest.runTest(module, "Check if TBBits initializes correctly", () => {
      const tb = new TBBits(32);
      if (tb.size !== 32) throw new Error("Initialization failed!");
    });

    TBTest.runTest(module, "Set and retrieve bits correctly", () => {
      const tb = new TBBits(32);
      tb.set(5);
      if (!tb.get(5)) throw new Error("Failed to set or retrieve the bit!");
    });

    TBTest.runTest(module, "Clear a bit correctly", () => {
      const tb = new TBBits(32);
      tb.set(5);
      tb.clear(5);
      if (tb.get(5)) throw new Error("Failed to clear the bit!");
    });

    TBTest.runTest(module, "Test clone functionality", () => {
      const tb = new TBBits(32);
      tb.set(5);      
      const tbClone = tb.clone();
      if (tbClone.size !== 32 || !tbClone.get(5)) throw new Error("Clone operation failed!");
    });

    TBTest.runTest(module, "Test toString functionality", () => {
      const tb = new TBBits(32);
      tb.set(5);
      const str = tb.toString();
      if (typeof str !== "string") throw new Error("toString didn't return a string!");
    });

    TBTest.runTest(module, "Test operateOnBit functionality", () => {
      const tb = new TBBits(32);
      tb.set(5);
      tb.operateOnBit(5, 1, "AND");
      if (!tb.get(5)) throw new Error("operateOnBit operation failed!");
    });

    TBTest.runTest(module, "Test invert functionality", () => {
      const tb = new TBBits(32);
      tb.set(5);
      tb.invert();
      if (tb.get(5)) throw new Error("Invert operation failed!");
    });

    TBTest.runTest(module, "Test getOnCount functionality", () => {
      const tb = new TBBits(32);
      tb.set(5);
      tb.set(6);
      if (tb.getOnCount() !== 2) throw new Error("Count operation failed!");
    });

    TBTest.runTest(module, "Test setTestPattern functionality", () => {
      const tb = new TBBits(32);
      tb.setTestPattern();
      // You may need additional logic to verify the pattern is as expected
    });

    TBTest.runTest(module, "Test setByteCountingPattern functionality", () => {
      const tb = new TBBits(32);
      tb.setByteCountingPattern();
      // You may need additional logic to verify the pattern is as expected
    });

    TBTest.runTest(module, "Test setSegmentedPattern functionality", () => {
      const tb = new TBBits(32);
      tb.setSegmentedPattern();
      // You may need additional logic to verify the pattern is as expected
    });

    TBTest.runTest(module, "Test getCompareHtml functionality", () => {
      const tb1 = new TBBits(32);
      const tb2 = new TBBits(32);
      tb1.set(5);
      const htmlStr = tb1.getCompareHtml(tb2);
      if (typeof htmlStr !== "string") throw new Error("getCompareHtml didn't return a string!");
    });

  }

  static testInitialization(size: number, iterations: number = 10000) {
    const start = performance.now();
    for (let i = 0; i < iterations; i++) {
      const tb = new TBBits(size);
    }
    const end = performance.now();
    console.log(`Initialization of TBBits with size ${size} took ${end - start}ms for ${iterations} iterations.`);
  }

  static testSetAndGet(bitIdx: number, value: boolean = true, iterations: number = 100000, ) {
    const tb = new TBBits(32);
    const start = performance.now();
    for (let i = 0; i < 100000; i++) {
      tb.set(bitIdx, value);
      tb.get(bitIdx);
    }
    const end = performance.now();
    console.log(`Set and Get operations took ${end - start}ms for ${iterations} iterations.`);
  }

  // Similarly, add performance tests for other methods

  static runSpeedTests() {
    this.testInitialization(512);
    this.testSetAndGet(10, true);
    // Call other tests here
  }

}

export { TBTest_tbbits };