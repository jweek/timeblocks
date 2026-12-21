// The highlighter returns the text it was given, with every token in a span, for every schedule
// in syntax.md, and every token class turns up.
const fs = require("fs");
const path = require("path");
const load = require("./load");
const { TBHighlighter } = load("tbhighlighter");

const text = fs.readFileSync(path.join(__dirname, "../../syntax.md"), "utf8").replace(/\r\n/g, "\n");
const schedules = [...text.matchAll(/```[a-z]*\n([\s\S]*?)```/g)].map((m) => m[1]).filter((s) => s.trim());
const extra = ["R(2W, 5 hours, 2023/1/1 9:00:30)", "DW(mon-fri) && H(9-17) || !D(12/25)", "/* open", "a < b & \"c\"", "M(jan-mar) // x\n- Y(2020-2022)", "DW(fri) AND RDM(1-7)"];
const unescape = (html) => html.replace(/<[^>]*>/g, "").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&amp;/g, "&");

let failed = 0;
let checked = 0;
const seen = new Set();
for (const schedule of [...schedules, ...extra]) {
  checked++;
  const html = TBHighlighter.highlight(schedule);
  if (unescape(html) !== schedule) { failed++; console.log("FAIL changed text:", JSON.stringify(schedule)); }
  if (/<(?!\/?span)/.test(html.replace(/<span class="tb-tok-[a-z]+">|<\/span>/g, ""))) { failed++; console.log("FAIL stray markup:", JSON.stringify(schedule)); }
  for (const m of html.matchAll(/tb-tok-([a-z]+)/g)) seen.add(m[1]);
}
for (const kind of ["comment", "date", "time", "unit", "number", "alias", "block", "operator", "separator"]) {
  checked++;
  if (!seen.has(kind)) { failed++; console.log("FAIL no schedule has a " + kind); }
}
// a few exact results
const spans = (s) => [...TBHighlighter.highlight(s).matchAll(/<span class="tb-tok-([a-z]+)">([^<]*)<\/span>/g)].map((m) => m[1] + ":" + m[2]).join(" ");
const expect = (input, want) => { checked++; const got = spans(input); if (got !== want) { failed++; console.log(`FAIL ${JSON.stringify(input)}: ${got}`); } };
expect("H(9-17)", "block:H separator:( number:9 separator:- number:17 separator:)");
expect("A - B", "operator:-");
expect("RDM(1-7)", "block:RDM separator:( number:1 separator:- number:7 separator:)");
expect("R(2D, 1D, 1/1)", "block:R separator:( unit:2D separator:, unit:1D separator:, date:1/1 separator:)");
expect("DW(mon) AND NOT H(9)", "block:DW separator:( alias:mon separator:) operator:AND operator:NOT block:H separator:( number:9 separator:)");
expect("R(2W, 1D, 2023/1/5 9:00)", "block:R separator:( unit:2W separator:, unit:1D separator:, date:2023/1/5 time:9:00 separator:)");
console.log(`highlighter: ${checked} checks, ${failed} failed`);
process.exit(failed ? 1 : 0);
