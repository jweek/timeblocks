/** occurrences at origin + k * every, lasting lasts, for k from first to last */
export interface Periodic {
  origin: number;
  every: number;
  lasts: number;
  first: number | null;
  last: number | null;
}
