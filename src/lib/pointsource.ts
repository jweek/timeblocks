export interface PointSource {
  readonly timeZone: string;
  getRangeData(
    start: Date,
    tickInterval: number,
    tickCount: number,
    options?: { maxSteps?: number; maxTicks?: number }
  ): { bits: { get(i: number): boolean } };
}
