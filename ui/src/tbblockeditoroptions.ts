/** options of a TBBlockEditor */
export interface TBBlockEditorOptions {
  /** the schedule to edit. Defaults to none */
  schedule?: string;
  /** an IANA zone name, for the time zone the schedule will be used in. Defaults to the zone of the machine */
  timeZone?: string;
  /** the handles a REF block may point at. Without it the Add block menu has no REF */
  references?: string[];
  /** called with the handle when the Open button of a REF block is pressed */
  onOpen?: (handle: string) => void;
  /** called with the text of the schedule after every edit */
  onChange?: (schedule: string) => void;
}
