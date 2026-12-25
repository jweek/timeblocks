/** a place in a text: the row and the column, both from 1. A column counts characters (code points), not UTF-16 units */
export interface TBPosition {
  row: number;
  column: number;
}
