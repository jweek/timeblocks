/** The colors the query editor gives the queries of a file that set none. They are hex, so the scrubber can blend them. */
export class QueryPalette {
  private static readonly COLORS = ["#3B82F6", "#10B981", "#F59E0B", "#EC4899", "#8B5CF6", "#06B6D4"];

  /** a `#RGB` or `#RRGGBB` color */
  static isHex(text: string | undefined): boolean {
    return text !== undefined && /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i.test(text.trim());
  }

  /** the color a query is drawn in: the one it sets if it is a hex color, else the one of its place in the file */
  static color(declared: string | undefined, index: number): string {
    return QueryPalette.isHex(declared) ? declared!.trim() : QueryPalette.COLORS[index % QueryPalette.COLORS.length];
  }
}
