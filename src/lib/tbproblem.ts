/** what is wrong in a text: the query that holds it (empty for the text as a whole), the row, and what is wrong */
export interface TBProblem {
  label: string;
  row: number;
  message: string;
}
