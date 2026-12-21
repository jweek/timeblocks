import { TBBlockEditor } from "timeblocks-ui";
import { element, themeSwitch } from "../shared/page";

themeSwitch();
const look = element<HTMLSelectElement>("look");
look.addEventListener("change", () => {
  if (look.value) document.documentElement.setAttribute("data-tb-look", look.value);
  else document.documentElement.removeAttribute("data-tb-look");
});
const text = element("text");
const editor = new TBBlockEditor(element("editor"), {
  schedule: "// office hours\n(DW(mon-fri) AND H(9-17)\n  OR DW(sat) AND H(10-14))\n  - NOT M(12) - DM(25)\nOR R(2W, 1D, 2023/1/2)",
  onChange: (schedule) => (text.textContent = schedule),
});
text.textContent = editor.getSchedule();
