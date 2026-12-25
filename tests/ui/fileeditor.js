// The query editor with the text of a tb file: selector, problems, views and what the preview is given.
const path = require("path");
const page = require("./dom");

const env = page();
const { document, app } = env;
const ui = require(path.join(__dirname, "../../ui/dist/timeblocks-ui.js"));

let failed = 0;
let checked = 0;
const check = (ok, message) => { checked++; if (!ok) { failed++; console.log("FAIL " + message); } };
const eq = (name, got, want) => check(JSON.stringify(got) === JSON.stringify(want), `${name}: ${JSON.stringify(got)} !== ${JSON.stringify(want)}`);
const change = (el, value) => { el.value = value; el.dispatchEvent(new env.window.Event("change", { bubbles: true })); };
const type = (editor, text) => { const input = editor.root.querySelector(".tb-query__input"); input.value = text; input.dispatchEvent(new env.window.Event("input", { bubbles: true })); };
const fresh = () => { const div = document.createElement("div"); app.appendChild(div); return div; };
const preview = { startDate: new Date(Date.UTC(2023, 0, 1)), tickInterval: 86400, duration: "30D", view: "composite" };
const make = (schedule, extra = {}) => {
  const div = fresh();
  const calls = { changes: [], active: [] };
  const editor = new ui.TBQueryEditor(div, { schedule, timeZone: "UTC", locale: "en-US", preview: { ...preview }, onChange: (t, e, p) => calls.changes.push([t, e, p?.view]), onActive: (l) => calls.active.push(l), ...extra });
  return { div, editor, calls, rows: () => editor.scrubber.options.rows, selector: () => div.querySelector(".tb-query__selector") };
};

const FILE = "@work: DW(mon-fri) AND H(9-17)\n@work.label: Office\n@work.color: #ff0000\n@night: H(22-6)\n@both: @work OR @night\n";

// ---- a single schedule is as it was ----
{
  const { div, editor, rows, selector } = make("DW(mon-fri)");
  eq("no selector for a schedule", selector().hidden, true);
  eq("active", editor.getActive(), undefined);
  eq("query", editor.getQuery(), "DW(mon-fri)");
  eq("one row, no color", [rows().length, rows()[0].layers[0].color], [1, undefined]);
  check(div.querySelector(".tb-query__highlight").innerHTML.includes("tb-tok-block"), "highlighted as a schedule");
  editor.destroy();
}

// ---- a file ----
{
  const { div, editor, calls, rows, selector } = make(FILE, { preview: { ...preview, columnInterval: 604800 } });
  eq("selector shown", selector().hidden, false);
  const options = [...selector().querySelectorAll("select")[0].querySelectorAll("option")].map((o) => [o.value, o.textContent]);
  eq("selector options use the label of the metadata", options, [["work", "Office"], ["night", "night"], ["both", "both"]]);
  eq("the first query is active", editor.getActive(), "work");
  eq("getQuery is the active query, expanded", editor.getQuery(), "DW(mon-fri) AND H(9-17)");
  check(div.querySelector(".tb-query__highlight").innerHTML.includes("tb-tok-header"), "highlighted as a file");
  eq("the description follows the active query", div.querySelector(".tb-query__description").textContent, "Mon–Fri 9–17");

  // composite: one row, blend layers, in file order, with the colours
  eq("composite is not locked", editor.scrubber.options.lockZoom, false);
  eq("composite keeps the columns", editor.scrubber.options.columnInterval, 604800);
  eq("composite is one row", rows().length, 1);
  eq("composite layers", rows()[0].layers.map((l) => [l.mode, l.color]), [["blend", "#ff0000"], ["blend", "#10B981"], ["blend", "#F59E0B"]]);

  // rows
  const views = selector().querySelectorAll("select")[1];
  eq("a View select", [...views.querySelectorAll("option")].map((o) => o.value), ["rows", "composite", "selected"]);
  change(views, "rows");
  eq("rows view", rows().map((r) => [r.name, r.layers.length, r.layers[0].mode, r.layers[0].color]), [["Office", 1, "over", "#ff0000"], ["night", 1, "over", "#10B981"], ["both", 1, "over", "#F59E0B"]]);
  eq("rows have one cell per tick", div.querySelector("canvas") !== null && editor.scrubber.options.columnInterval, undefined);
  eq("rows are 24 high and the zoom is locked", [editor.scrubber.options.height, editor.scrubber.options.cellHeight, editor.scrubber.options.lockZoom], ["auto", 24, true]);
  eq("the view is reported", calls.changes[calls.changes.length - 1][2], "rows");
  change(selector().querySelectorAll("select")[1], "composite");

  // selecting a query
  change(selector().querySelectorAll("select")[0], "night");
  eq("setActive by the selector", [editor.getActive(), calls.active], ["night", ["night"]]);
  eq("getQuery follows", editor.getQuery(), "H(22-6)");
  editor.setActive("both");
  eq("getQuery expands references", editor.getQuery(), "( DW(mon-fri) AND H(9-17) ) OR ( H(22-6) )");
  editor.setActive("nope");
  eq("an unknown label is ignored", editor.getActive(), "both");

  // the active query survives edits, and falls back to the first if its label goes
  type(editor, FILE + "@extra: H(1)\n");
  eq("kept across an edit", editor.getActive(), "both");
  type(editor, FILE.replace("@both:", "@mixed:"));
  eq("falls back to the first", editor.getActive(), "work");
  editor.setSchedule(FILE);
  eq("a new text starts at the first", editor.getActive(), "work");
  editor.destroy();
  eq("destroy removes it", div.children.length, 0);
}

// ---- problems ----
{
  const bad = "@a: H(9)\n@b: H(1) AND (\n@c: @a AND @zzz\n@d: @a\n";
  const { div, editor, rows } = make(bad);
  const lines = [...div.querySelectorAll(".tb-query__error div")].map((d) => d.textContent);
  eq("each problem is a line", lines, ["row 2: b: Unclosed parenthesis at row:1, col:11", "row 3: c: @zzz is not defined"]);
  check(div.querySelector(".tb-query__input").getAttribute("aria-invalid") === "true", "aria-invalid");
  eq("the active query is fine, so no error", editor.getError(), "");
  eq("queries with a problem are left out", rows()[0].layers.length, 2);
  eq("and named", div.querySelector(".tb-query__preview-error").textContent, "not shown: b, c");
  editor.setActive("b");
  check(editor.getError() !== "", "the error of the active query");
  eq("no description for a bad query", div.querySelector(".tb-query__description").textContent, "");
  editor.destroy();
}
{
  // more than five problems are capped
  const text = Array.from({ length: 8 }, (_, i) => `@q${i}: H(`).join("\n");
  const { div, editor } = make(text);
  const lines = [...div.querySelectorAll(".tb-query__error div")].map((d) => d.textContent);
  eq("capped at five and a count", [lines.length, lines[5]], [6, "and 3 more"]);
  editor.destroy();
}
{
  // every query bad: the preview is blank
  const { div, editor, rows } = make("@a: H(\n@b: H(");
  eq("blank", rows()[0].layers.length, 1);
  eq("blank layer is never on", rows()[0].layers[0].schedule.isActive(new Date(Date.UTC(2023, 0, 2, 9))), false);
  eq("the note", div.querySelector(".tb-query__preview-error").textContent, "not shown: a, b");
  editor.destroy();
}

// ---- limits of the composite ----
{
  const many = Array.from({ length: 9 }, (_, i) => `@q${i}: DM(${i + 1})`).join("\n");
  const { div, editor, rows } = make(many);
  eq("seven layers", rows()[0].layers.length, 7);
  eq("and the note", div.querySelector(".tb-query__preview-error").textContent, "showing 7 of 9");
  const views = div.querySelector(".tb-query__selector").querySelectorAll("select")[1];
  change(views, "rows");
  eq("the rows view shows all nine", rows().length, 9);
  editor.destroy();
}

// ---- a file of one query is the row of today, and a preview is optional ----
{
  const { editor, rows, selector } = make("@only: H(9)");
  eq("one query, one row, in its colour", [rows().length, rows()[0].layers[0].mode, rows()[0].layers[0].color], [1, "over", "#3B82F6"]);
  eq("no View select with one query", selector().querySelectorAll("select").length, 1);
  editor.destroy();
}
{
  const div = fresh();
  const editor = new ui.TBQueryEditor(div, { schedule: FILE, timeZone: "UTC" });
  eq("no preview, no View select, a selector", [div.querySelectorAll("canvas").length, div.querySelector(".tb-query__selector").querySelectorAll("select").length], [0, 1]);
  editor.destroy();
}


// ---- the blocks write back into the file ----
{
  const click = (el) => el.dispatchEvent(new env.window.Event("click", { bubbles: true }));
  const tab = (div) => [...div.querySelectorAll("button")].find((b) => b.textContent === "Blocks");
  const { div, editor, calls } = make(FILE);
  check(!tab(div).disabled, "blocks are available for a query");
  click(tab(div));
  eq("the blocks hold the query as written", editor.blocks.getSchedule().trim(), "DW(mon-fri) AND H(9-17)");
  editor.fromBlocks("DW(mon-fri) AND H(8-17)");
  eq("only the query changed", editor.getSchedule(), FILE.replace("H(9-17)", "H(8-17)"));
  eq("onChange has the whole text", calls.changes[calls.changes.length - 1][0], FILE.replace("H(9-17)", "H(8-17)"));
  eq("the preview and description follow", div.querySelector(".tb-query__description").textContent, "Mon–Fri 8–17");
  // another query in the selector reloads the blocks
  editor.setActive("night");
  eq("blocks follow the active query", editor.blocks.getSchedule().trim(), "H(22-6)");
  editor.fromBlocks("H(23-5)");
  eq("the second query changed", editor.getSchedule(), FILE.replace("H(9-17)", "H(8-17)").replace("H(22-6)", "H(23-5)"));
  editor.destroy();
}
for (const [name, text, active, written, want] of [
  ["several rows, metadata after", "@a: H(1)\nAND DW(mon)\n@a.label: L\n@b: H(2)", "a", "H(5)", "@a: H(5)\n@a.label: L\n@b: H(2)"],
  ["text on the next row", "@a:\nH(1)\n@b: H(2)", "a", "H(7)", "@a:\nH(7)\n@b: H(2)"],
  ["two headers on a row", "@a: H(1) @b: H(2)", "a", "H(5)", "@a: H(5) @b: H(2)"],
  ["the second of two on a row", "@a: H(1) @b: H(2)\n", "b", "H(6)", "@a: H(1) @b: H(6)\n"],
  ["an empty entry", "@a:\n@b: H(2)", "a", "H(3)", "@a: H(3)\n@b: H(2)"],
  ["a trailing comment goes with the text", "@a: H(1) // one\n@b: H(2)", "a", "H(5) // five", "@a: H(5) // five\n@b: H(2)"],
  ["astral characters before", "// \u{1F600}\n@a: H(1)\n@b: H(2)", "b", "H(9)", "// \u{1F600}\n@a: H(1)\n@b: H(9)"],
  ["a BOM", "\ufeff@a: H(1)\n@b: H(2)", "a", "H(4)", "\ufeff@a: H(4)\n@b: H(2)"],
]) {
  const { editor } = make(text);
  editor.setActive(active);
  editor.fromBlocks(written);
  eq("write back: " + name, editor.getSchedule(), want);
  editor.destroy();
}
{
  const { div, editor } = make("@a: H(1)\n@a.label: x\nAND DW(mon)\n@b: H(2)");
  const tab = [...div.querySelectorAll("button")].find((b) => b.textContent === "Blocks");
  eq("a metadata line inside a query disables the blocks", [tab.disabled, tab.title], [true, "a metadata line is inside this query"]);
  editor.setActive("b");
  eq("another query is fine", tab.disabled, false);
  editor.destroy();
}
{
  const { div, editor } = make("@a: H(1)\n@b: H(");
  const tab = [...div.querySelectorAll("button")].find((b) => b.textContent === "Blocks");
  check(!tab.disabled, "a good query next to a bad one has blocks");
  editor.setActive("b");
  check(tab.disabled, "a bad query has none");
  editor.destroy();
}

// ---- the reference block ----
{
  const click = (el) => el.dispatchEvent(new env.window.Event("click", { bubbles: true }));
  const text = "@a: H(1)\n@b: @a OR H(2)\n@c: @b\n@d: H(4)\n";
  const { div, editor, calls } = make(text);
  const blocksTab = [...div.querySelectorAll("button")].find((b) => b.textContent === "Blocks");
  editor.setActive("a");
  click(blocksTab);
  const menu = () => [...div.querySelectorAll(".tb-blocks__add")[0].querySelectorAll("option")].map((o) => o.value);
  check(menu().includes("REF"), "REF is in the menu when references are given");
  change(div.querySelectorAll(".tb-blocks__add")[0], "REF");
  const pick = () => div.querySelector(".tb-blocks__block select[aria-label=Query]");
  eq("a does not offer b or c, which lead back to it", [...pick().querySelectorAll("option")].map((o) => o.value), ["", "d"]);
  change(pick(), "d");
  eq("written as @d", editor.getSchedule(), "@a: @d\nAND H(1)\n@b: @a OR H(2)\n@c: @b\n@d: H(4)\n");
  eq("the reference expands", editor.getQuery(), "( H(4) )\nAND H(1)");
  const open = [...div.querySelectorAll(".tb-blocks__block button")].find((b) => b.textContent === "Open");
  click(open);
  eq("Open makes the query active", [editor.getActive(), calls.active[calls.active.length - 1]], ["d", "d"]);
  editor.destroy();
}
{
  // without a file the blocks have no REF
  const div = fresh();
  const editor = new ui.TBQueryEditor(div, { schedule: "H(1)", timeZone: "UTC" });
  [...div.querySelectorAll("button")].find((b) => b.textContent === "Blocks").dispatchEvent(new env.window.Event("click", { bubbles: true }));
  check(![...div.querySelectorAll(".tb-blocks__add")[0].querySelectorAll("option")].some((o) => o.value === "REF"), "no REF for a single schedule");
  editor.destroy();
}

// ---- the default view is rows, and selected shows the active query alone ----
{
  const { div, editor, rows, selector } = make(FILE, { preview: { startDate: preview.startDate, tickInterval: 86400, duration: "30D" } });
  eq("rows by default", [rows().length, selector().querySelectorAll("select")[1].value], [3, "rows"]);
  change(selector().querySelectorAll("select")[1], "selected");
  eq("selected is one row in the query's colour", [rows().length, rows()[0].layers.length, rows()[0].layers[0].mode, rows()[0].layers[0].color], [1, 1, "over", "#ff0000"]);
  eq("the colour follows the active query", (editor.setActive("night"), rows()[0].layers[0].color), "#10B981");
  editor.setActive("work");
  eq("selected keeps the zoom free", editor.scrubber.options.lockZoom, false);
  const at = (h) => rows()[0].layers[0].schedule.isActive(new Date(Date.UTC(2023, 0, 2, h)));
  eq("selected shows the first query", [at(10), at(23)], [true, false]);
  editor.setActive("night");
  eq("and follows the active query", [at(10), at(23)], [false, true]);
  editor.destroy();
}
{
  const { div, editor, rows, selector } = make("@a: H(1)\n@b: H(", { preview: { ...preview, view: "selected" } });
  eq("a good active query is shown", [rows().length, div.querySelector(".tb-query__preview-error").textContent], [1, ""]);
  editor.setActive("b");
  eq("a bad one is not", div.querySelector(".tb-query__preview-error").textContent, "not shown: b");
  editor.destroy();
}

// ---- @.subset limits the rows and composite views ----
{
  const text = FILE + "@.subset: @night @work @nope\n";
  const { div, editor, rows, selector } = make(text, { preview: { ...preview, view: "rows" } });
  eq("rows follow the subset order", rows().map((r) => r.name), ["night", "Office"]);
  eq("a name the file lacks is noted", div.querySelector(".tb-query__preview-error").textContent, "not shown: nope");
  eq("the selector lists every query", selector().querySelectorAll("select")[0].querySelectorAll("option").length, 3);
  change(selector().querySelectorAll("select")[1], "composite");
  eq("composite follows it too", rows()[0].layers.map((l) => l.color), ["#10B981", "#ff0000"]);
  change(selector().querySelectorAll("select")[1], "selected");
  editor.setActive("both");
  eq("selected shows a query outside the subset", rows()[0].layers.length, 1);
  editor.destroy();
}
{
  const { rows, editor } = make(FILE + "@.subset: @zzz\n", { preview: { ...preview, view: "rows" } });
  eq("a subset of unknown names draws everything", rows().length, 3);
  editor.destroy();
}

// ---- @.column and @.locale are starting values ----
{
  const base = { startDate: preview.startDate, tickInterval: 3600, duration: "7D", view: "selected" };
  const text = "@.column: day\n@.locale: de-DE\n@a: H(1)\n";
  const { editor } = make(text, { locale: undefined, preview: base });
  eq("the file sets the column", editor.scrubber.options.columnInterval, 86400);
  eq("and the locale", editor.scrubber.options.locale, "de-DE");
  editor.setSchedule("@a: H(1)\n");
  eq("a text without them has neither", [editor.scrubber.options.columnInterval, editor.scrubber.options.locale], [86400, undefined]);
  editor.destroy();
  const page = make(text, { locale: "fr-FR", preview: { ...base, tickInterval: 86400, duration: "60D", columnInterval: 604800 } });
  eq("the page's options win", [page.editor.scrubber.options.columnInterval, page.editor.scrubber.options.locale], [604800, "fr-FR"]);
  page.editor.destroy();
  const bad = make("@.column: fortnight\n@.locale: not a tag!\n@a: H(1)", { locale: undefined, preview: base });
  eq("values that mean nothing are ignored", [bad.editor.scrubber.options.columnInterval, bad.editor.scrubber.options.locale], [undefined, undefined]);
  bad.editor.destroy();
  const unfit = make("@.column: hour\n@a: H(1)", { preview: { ...base, tickInterval: 86400 } });
  eq("a column the tick does not fit is ignored", unfit.editor.scrubber.options.columnInterval, undefined);
  unfit.editor.destroy();
}

console.log(`file editor: ${checked} checks, ${failed} failed`);
if (failed) process.exit(1);
