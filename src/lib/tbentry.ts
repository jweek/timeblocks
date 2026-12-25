import { TBPosition } from "./tbposition";

/** one query of a file */
export interface TBEntry {
  /** the name as written, or `query 1`, `query 2` for the unnamed. In inline text the unnamed are labelled by their expression */
  label: string;
  /** undefined for an unnamed query */
  name: string | undefined;
  /** the row of its header, from 1 */
  row: number;
  /** its place among the queries, in the order written */
  index: number;
  /** the first character after the colon of its header */
  from: TBPosition;
  /** just after the last character of its text that is not blank, comments included. `from` if it has none */
  to: TBPosition;
}
