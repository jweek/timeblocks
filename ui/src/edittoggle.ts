/** how a block of toggles maps its values to numbers */
export interface EditToggle {
  /** the value of the first toggle */
  min: number;
  /** the number of toggles */
  size: number;
  /** true when a range includes its last value. H, N and S ranges do not */
  inclusive: boolean;
  /** names for the values, in order */
  names?: string[];
  /** toggles per row */
  columns: number;
}
