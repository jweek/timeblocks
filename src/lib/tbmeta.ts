/** a metadata line, `@handle.key: value`, or a file setting, `@.key: value` */
export interface TBMeta {
  /** lower case; empty for a file setting */
  name: string;
  /** lower case */
  key: string;
  /** the rest of the line, trimmed and as written */
  value: string;
  row: number;
}
