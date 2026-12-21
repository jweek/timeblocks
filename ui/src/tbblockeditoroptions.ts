/** options of a TBBlockEditor */
export interface TBBlockEditorOptions {
  /** the schedule to edit. Defaults to none */
  schedule?: string;
  /** an IANA zone name, for the time zone the schedule will be used in. Defaults to the zone of the machine */
  timeZone?: string;
  /** called with the text of the schedule after every edit */
  onChange?: (schedule: string) => void;
}
