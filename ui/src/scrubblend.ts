import type { TBScrubLayer } from "./tbscrublayer";

/** The colours of a row whose layers are all `blend`: a cell holds a bit for each layer that is on, and is drawn in their average. */
export class ScrubBlend {
  /** the most layers a blend row may have */
  static readonly MAX_LAYERS = 7;

  /** the parts of `#RGB` or `#RRGGBB`, or undefined for any other text */
  static parse(text: string): [number, number, number] | undefined {
    const found = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(text.trim());
    if (!found) return undefined;
    const hex = found[1].length === 3 ? found[1].replace(/./g, (c) => c + c) : found[1];
    return [parseInt(hex.slice(0, 2), 16), parseInt(hex.slice(2, 4), 16), parseInt(hex.slice(4, 6), 16)];
  }

  /** true for a row that has layers and all of them blend */
  static isBlend(layers: TBScrubLayer[]): boolean {
    return layers.length > 0 && layers.every((layer) => layer.mode === "blend");
  }

  /** the color of each cell value of a blend row, indexed by the bits of the layers that are on. 0 is off */
  static table(layers: TBScrubLayer[]): string[] {
    const parts = layers.map((layer) => ScrubBlend.parse(layer.color ?? "") ?? [0, 0, 0]);
    const table: string[] = [""];
    for (let mask = 1; mask < 1 << layers.length; mask++) {
      const on = parts.filter((_, i) => (mask & (1 << i)) !== 0);
      const avg = [0, 1, 2].map((k) => Math.round(on.reduce((sum, p) => sum + p[k], 0) / on.length));
      table.push(`rgb(${avg[0]}, ${avg[1]}, ${avg[2]})`);
    }
    return table;
  }
}
