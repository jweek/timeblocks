/** a part of the expression that can be asked about exact moments */
export interface Source {
  /**
   * the first moment from t on at which the source is on (want = true) or off.
   * a result of limit or later means there is none before limit
   */
  next(t: number, want: boolean, limit: number): number;
}
