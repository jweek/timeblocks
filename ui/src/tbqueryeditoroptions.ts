import type { TBDateLabels } from "timeblocks";
import { TBPreview } from "./tbpreview";

/** options of a TBQueryEditor */
export interface TBQueryEditorOptions {
  /** the schedule text. Defaults to none */
  schedule?: string;
  /** the name the text is sent under when the editor is in a form */
  name?: string;
  /** an IANA zone name. Defaults to the zone of the machine */
  timeZone?: string;
  /** a BCP 47 language tag for the dates the scrubber shows */
  locale?: string;
  /** the text of the scrubber's footer. Defaults to one made from timeZone and locale */
  labels?: TBDateLabels;
  /** shows a scrubber with the schedule above the tabs. Without it there is none */
  preview?: TBPreview;
  /** shows a short description of the schedule after the tabs, such as "Mon–Fri 9–17". Defaults to true */
  describe?: boolean;
  /** called when another query of a tb file becomes the active one, with its label */
  onActive?: (label: string | undefined) => void;
  /** called after every edit, from either tab, with the text, why it is not valid ("" if it is) and the preview */
  onChange?: (schedule: string, error: string, preview?: TBPreview) => void;
}
