/** options for getRangeData */
export interface TBRangeOptions {
  /**
   * how many steps a query may take before it fails with a TBLimitError.
   * Infinity turns the limit off. Defaults to 5,000,000, about a second
   */
  maxSteps?: number;
  /**
   * how many ticks a query may have before it fails with a TBLimitError.
   * Infinity turns the limit off. Defaults to 1,000,000
   */
  maxTicks?: number;
}
