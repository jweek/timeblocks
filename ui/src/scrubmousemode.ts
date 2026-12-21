/** what a drag on the scrubber is doing */
export enum ScrubMouseMode {
  IDLE,
  /** pressed in the view, not yet known whether it pans or zooms */
  PRESSED,
  PAN,
  ZOOM,
  HANDLE,
}
