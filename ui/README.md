# timeblocks-ui

Controls for [TimeBlocks](https://timeblocks.org) schedules, in plain TypeScript and the DOM, with no framework: a query editor, a block editor, a scrubber and a calendar. They need the `timeblocks` library.

```
npm install timeblocks timeblocks-ui
```

```ts
import { TBQueryEditor } from "timeblocks-ui";
import "timeblocks-ui/css";

new TBQueryEditor(document.getElementById("editor")!, {
  schedule: "DW(mon-fri) AND H(9-17)",
  timeZone: "UTC",
});
```

The stylesheet is one file with custom properties (`--tb-*`) you can redeclare to theme every control. It follows light and dark.

The block editor is a terminal look by default. Two more are optional: `corporate` and `playground` (snapped pieces). Load `timeblocks-ui/css/corporate` or `timeblocks-ui/css/playground` after the main file and set `data-tb-look="corporate"` or `"playground"` on any ancestor of the editor.

Each control also has its own entry point if you want a smaller bundle: `timeblocks-ui/scrubber`, `/calendar`, `/blocks` and `/query`.

Documentation: https://timeblocks.org/docs/timeblocks-ui

MIT licence.
