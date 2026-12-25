/**
 * How a layer works on the layers below it. `over` draws its color where it is on. `mask` keeps
 * what is below only where it is on. `cut` removes what is below where it is on. `dim` leaves what
 * is below alone where it is on and shows it dimmed where it is off.
 * `blend` draws a cell in the average color of the layers that are on in it. Every layer of the row must be `blend`, with a `#RGB` or `#RRGGBB` color, and there are at most 7.
 */
export type ScrubLayerMode = "over" | "mask" | "cut" | "dim" | "blend";
