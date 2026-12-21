/**
 * How a layer works on the layers below it. `over` draws its color where it is on. `mask` keeps
 * what is below only where it is on. `cut` removes what is below where it is on. `dim` leaves what
 * is below alone where it is on and shows it dimmed where it is off.
 */
export type ScrubLayerMode = "over" | "mask" | "cut" | "dim";
