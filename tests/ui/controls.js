// The controls in a page: they draw what the schedule says, react to clicks and clean up.
const path = require("path");
const page = require("./dom");

const env = page();
const { document, calls, app } = env;
const { TimeBlocks, TBInterval } = require("timeblocks");
const ui = require(path.join(__dirname, "../../ui/dist/timeblocks-ui.js"));

let failed = 0;
let checked = 0;
const check = (ok, message) => { checked++; if (!ok) { failed++; console.log("FAIL " + message); } };
const eq = (name, got, want) => check(got === want, `${name}: ${JSON.stringify(got)} !== ${JSON.stringify(want)}`);
const click = (el) => el.dispatchEvent(new env.window.Event("click", { bubbles: true }));
const change = (el, value) => { el.value = value; el.dispatchEvent(new env.window.Event("change", { bubbles: true })); };
const fresh = () => { const div = document.createElement("div"); app.appendChild(div); return div; };
const button = (root, text) => [...root.querySelectorAll("button")].find((b) => b.textContent === text);
const date = (s) => new Date(s);

// ---- calendar ----
{
  const div = fresh();
  const tb = new TimeBlocks("DW(mon-fri)", { timeZone: "America/New_York" });
  const changes = [];
  const calendar = new ui.TBCalendar(div, { viewType: "month", displayDate: date("2023-01-15T12:00:00Z"), timeZone: "America/New_York", locale: "en-US", onChange: (s) => changes.push(s.viewType) });
  calendar.addSchedule(new ui.TBCalendarSchedule(tb, "work", "Work"));
  eq("month title", div.querySelector(".tb-calendar__title").textContent, "January 2023");
  const heads = [...div.querySelectorAll("thead th")].map((th) => th.textContent);
  eq("week starts Monday", heads.join(","), "Mon,Tue,Wed,Thu,Fri,Sat,Sun");
  eq("active days", div.querySelectorAll("td.tb-calendar__cell--on").length, 22);
  eq("days drawn", [...div.querySelectorAll("td")].filter((td) => /^\d+$/.test(td.textContent)).length, 31);
  eq("first day is a Sunday, in the last column", div.querySelector("tbody tr").children[6].textContent, "1");
  const on = div.querySelector("td.tb-calendar__cell--on");
  check(on.style.getPropertyValue("background-color").includes("--tb-sched-work"), "the cell is painted with the type's variable");
  check(!document.body.innerHTML.includes(' style="') || /background-color/.test(document.body.innerHTML), "styles are set through CSSOM");
  click(button(div, "Next"));
  eq("next month", div.querySelector(".tb-calendar__title").textContent, "February 2023");
  click(button(div, "Previous"));
  click(button(div, "Previous"));
  eq("previous month", div.querySelector(".tb-calendar__title").textContent, "December 2022");
  eq("onChange fires", changes.length, 3);
  change(div.querySelector(".tb-calendar__view"), "year");
  eq("year view", div.querySelector(".tb-calendar__title").textContent, "2022");
  eq("year cells", div.querySelectorAll("td").length, 12);
  calendar.setOptions({ displayDate: date("2023-03-12T12:00:00Z"), viewType: "week" });
  eq("week columns", div.querySelectorAll("thead th").length, 8);
  eq("week rows", div.querySelectorAll("tbody tr").length, 24);
  // on 2023-03-12 in New York the clocks skip 2:00, so that cell is not drawn
  const blanks = div.querySelectorAll("td.tb-calendar__cell--blank").length;
  eq("the skipped hour is left out", blanks, 1);
  calendar.setOptions({ displayDate: date("2023-01-05T15:00:00Z"), viewType: "day", tickInterval: 1800 });
  eq("day rows", div.querySelectorAll("tbody tr").length, 24);
  eq("day columns", div.querySelectorAll("tbody tr")[0].children.length, 3);
  calendar.setOptions({ viewType: "hour", tickInterval: 600 });
  eq("hour cells", div.querySelectorAll("tbody td").length, 6);
  let threw = "";
  try { calendar.setOptions({ tickInterval: 7 }); } catch (e) { threw = e.message; }
  check(threw.includes("divides an hour"), "a tick that does not divide an hour is refused");
  calendar.destroy();
  eq("destroy removes the calendar", div.children.length, 0);
}

// ---- scrubber ----
{
  const div = fresh();
  const tb = new TimeBlocks("DW(mon-fri)", { timeZone: "UTC" });
  const changes = [];
  const scrubber = new ui.TBScrubber(div, {
    rows: [new ui.TBScrubRow("Work", [new ui.TBScrubLayer(tb)])],
    startDate: date("2023-01-01T00:00:00Z"), duration: "60D", tickInterval: 86400, timeZone: "UTC", locale: "en-US", cellWidth: 12, height: 100,
    onChange: (v) => changes.push(v),
  });
  eq("one canvas", div.querySelectorAll("canvas").length, 1);
  check(calls.fillRect > 0, "the scrubber draws");
  check(calls.fillText.includes("Work"), "the row name is drawn");
  check(calls.fillText.some((t) => t === "January 2023" || t === "February 2023"), "the footer names months: " + calls.fillText.slice(0, 5));
  eq("cell width", scrubber.cellWidth, 12);
  scrubber.setOptions({ cellWidth: 99 });
  eq("cell width is limited", scrubber.cellWidth, 25);
  scrubber.scrollToPercent(50);
  check(scrubber.scrollOffset >= 0, "scrolling works");
  let threw = "";
  try { new ui.TBScrubber(fresh(), { rows: [] }); } catch (e) { threw = e.message; }
  eq("empty rows", threw, "rows must not be empty");
  scrubber.destroy();
  eq("destroy removes the canvas", div.children.length, 0);
}

// ---- scrubber: sizes, grid, levels ----
{
  const tb = new TimeBlocks("DW(mon-fri) AND H(9-17)", { timeZone: "UTC" });
  const row = () => [new ui.TBScrubRow("", [new ui.TBScrubLayer(tb)])];
  const base = { startDate: date("2023-01-01T00:00:00Z"), timeZone: "UTC", locale: "en-US" };
  const height = (el) => Number(el.querySelector("canvas").height);
  const throwsError = (name, make) => {
    try { make(); eq(name, "did not throw", "threw"); } catch (e) { eq(name, e.name, "TBError"); }
  };

  // the limit is on the rows of a column, so any number of queries is allowed
  {
    const two = [new ui.TBScrubRow("A", [new ui.TBScrubLayer(tb)]), new ui.TBScrubRow("B", [new ui.TBScrubLayer(tb, undefined, "dim")]), new ui.TBScrubRow("C", [new ui.TBScrubLayer(tb)])];
    const box = fresh();
    const many = new ui.TBScrubber(box, { ...base, rows: two, duration: "30D", tickInterval: 3600, columnInterval: 86400 });
    eq("three queries of 24 rows are drawn", box.querySelectorAll("canvas").length, 1);
    many.destroy();
  }
  throwsError("more than 60 rows in a column", () => new ui.TBScrubber(fresh(), { ...base, rows: row(), duration: "30D", tickInterval: 3600, columnInterval: 604800 }));

  // defaults by tick
  const day = new ui.TBScrubber(fresh(), { ...base, rows: row(), duration: "30D" });
  eq("a day cell is 10 wide by default", day.cellWidth, 10);
  const week = new ui.TBScrubber(fresh(), { ...base, rows: row(), duration: "1Y", tickInterval: 604800 });
  eq("a week cell is 14 wide", week.cellWidth, 14);
  day.setOptions({ tickInterval: 3600 });
  eq("a new tick resets the width", day.cellWidth, 8);

  // height
  const auto = fresh();
  new ui.TBScrubber(auto, { ...base, rows: row(), duration: "30D", height: "auto", cellHeight: 30 });
  eq("auto height is the rows, the bar and the footer", height(auto), 15 + 30 + 20);
  const two = fresh();
  new ui.TBScrubber(two, { ...base, rows: [...row(), ...row()], duration: "30D", height: "auto", showFooter: false });
  eq("auto height of two rows without a footer", height(two), 15 + 24 * 2);
  const fixed = fresh();
  new ui.TBScrubber(fixed, { ...base, rows: row(), duration: "30D", height: 150 });
  eq("a number is the canvas height", height(fixed), 150);

  // a duration of a hundred years of seconds costs nothing until it is shown
  const long = new ui.TBScrubber(fresh(), { ...base, rows: row(), duration: "100Y", tickInterval: 1 });
  long.scrollToPercent(50);
  check(long.scrollOffset > 0, "scrolling a hundred years of seconds");
  throwsError("a duration that ends before the start", () => new ui.TBScrubber(fresh(), { ...base, rows: row(), duration: "1M - 40D" }));
  throwsError("a bad duration", () => new ui.TBScrubber(fresh(), { ...base, rows: row(), duration: "1X" }));
  throwsError("a layer in another zone", () => new ui.TBScrubber(fresh(), { ...base, rows: row(), timeZone: "America/New_York" }));

  // columns
  const gridEl = fresh();
  const changes = [];
  const grid = new ui.TBScrubber(gridEl, { ...base, rows: row(), duration: "2W", tickInterval: 3600, columnInterval: 86400, onChange: (v) => changes.push(v) });
  eq("stacked cells default to 300 high", height(gridEl), 300);
  check(calls.fillText.some((t) => String(t).includes("2023")), "a column is labelled with its month");
  grid.setOptions({ height: "auto" });
  eq("auto height is 24 cells of 6, the bar and the footer", height(gridEl), 15 + 20 + 24 * 6);
  grid.setOptions({ height: "auto", cellHeight: 10 });
  eq("auto height follows cellHeight", height(gridEl), 15 + 20 + 24 * 10);
  grid.setOptions({ height: 100 });
  eq("a number is that high", height(gridEl), 100);
  grid.scrollToPercent(100);
  check(grid.scrollOffset >= 0, "a grid scrolls");
  const twoRows = fresh();
  new ui.TBScrubber(twoRows, { ...base, rows: [...row(), ...row()], tickInterval: 3600, columnInterval: 86400, height: "auto", showFooter: false });
  eq("two rows stack their bands", height(twoRows), 15 + 2 * 24 * 6);
  throwsError("a column interval of five days", () => new ui.TBScrubber(fresh(), { ...base, rows: row(), columnInterval: 5 * 86400, tickInterval: 3600 }));
  throwsError("a tick that does not fit the column", () => new ui.TBScrubber(fresh(), { ...base, rows: row(), columnInterval: TBInterval.YEAR, tickInterval: 5 * TBInterval.MONTH }));
  new ui.TBScrubber(fresh(), { ...base, rows: row(), columnInterval: TBInterval.MONTH, tickInterval: TBInterval.WEEK, duration: "1Y" });
  grid.destroy();

  // footer labels keep a space between them, and the same ones show wherever the view is
  {
    const el = fresh();
    calls.at = [];
    const narrow = new ui.TBScrubber(el, { ...base, rows: row(), duration: "3Y", tickInterval: 86400, columnInterval: 604800, cellWidth: 5, height: 120 });
    const shown = () => calls.at.filter(([t]) => /^([A-Z][a-z]+ )?20\d\d$/.test(t)).sort((p, q) => p[1] - q[1]);
    const labels = shown();
    check(labels.length >= 2, "there are footer labels: " + labels.length);
    const apart = labels.every((l, i) => i === 0 || l[1] - labels[i - 1][1] >= labels[i - 1][0].length * 6);
    check(apart, "footer labels over week columns do not touch: " + JSON.stringify(labels.slice(0, 4)));
    const kinds = (list) => [...new Set(list.map(([t]) => t.replace(/\d+/, "N")))].join();
    narrow.scrollToPercent(40);
    calls.at = [];
    narrow.redraw();
    eq("scrolling keeps the kind of label", kinds(shown()), kinds(labels));
  }

  // levels
  const levels = ui.TBScrubLevel.standard();
  const seen = [];
  const zoomable = new ui.TBScrubber(fresh(), { ...base, rows: row(), duration: "5Y", levels, level: 2, height: 200, onChange: (v) => seen.push(v) });
  eq("the level is the one given", zoomable.getLevel(), 2);
  zoomable.zoomIn();
  eq("zoom in goes finer", zoomable.getLevel(), 3);
  zoomable.zoomIn();
  zoomable.zoomIn();
  eq("zoom in stops at the finest", zoomable.getLevel(), 4);
  zoomable.zoomOut();
  eq("zoom out goes coarser", zoomable.getLevel(), 3);
  zoomable.setLevel(0);
  zoomable.zoomOut();
  eq("zoom out stops at the coarsest", zoomable.getLevel(), 0);
  eq("onChange carries the level", seen[seen.length - 1].level, 0);
  const defaultLevel = new ui.TBScrubber(fresh(), { ...base, rows: row(), duration: "1Y", levels });
  eq("the last level is the default", defaultLevel.getLevel(), levels.length - 1);
  // a zoom keeps the instant at the center in place, in a strip and in a grid
  const anchored = (name, scrubber, from, to) => {
    scrubber.setLevel(from);
    scrubber.scrollToPercent(37);
    const x = scrubber.center();
    const before = scrubber.anchorAt(x);
    scrubber.setLevel(to);
    const after = scrubber.anchorAt(x);
    const step = (i) => (levels[i].columnInterval ?? levels[i].tickInterval) * 1000;
    const near = to > from ? after >= before && after - before < step(from) : after <= before && before - after < step(to);
    check(`the anchor holds across a zoom ${name}`, near, `${new Date(before).toISOString()} then ${new Date(after).toISOString()}`);
  };
  const strip = new ui.TBScrubber(fresh(), { ...base, rows: row(), duration: "30Y", levels: [levels[0], new ui.TBScrubLevel(86400), new ui.TBScrubLevel(3600)], height: 120 });
  anchored("in a strip, in", strip, 0, 1);
  anchored("in a strip, in again", strip, 1, 2);
  anchored("in a strip, out", strip, 2, 1);
  const gridLevels = new ui.TBScrubber(fresh(), { ...base, rows: row(), duration: "30Y", levels, height: 200 });
  anchored("in a grid, in", gridLevels, 1, 2);
  anchored("in a grid, in again", gridLevels, 2, 3);
  anchored("in a grid, out", gridLevels, 4, 3);
  anchored("from a grid to a strip", gridLevels, 1, 0);
  throwsError("levels with a tick", () => new ui.TBScrubber(fresh(), { ...base, rows: row(), levels, tickInterval: 3600 }));
  throwsError("a bad level", () => new ui.TBScrubber(fresh(), { ...base, rows: row(), levels: [new ui.TBScrubLevel(86400, 5 * 86400)] }));
  throwsError("a level out of range", () => new ui.TBScrubber(fresh(), { ...base, rows: row(), levels, level: 9 }));
}

// ---- block editor ----
{
  const div = fresh();
  const texts = [];
  const editor = new ui.TBBlockEditor(div, { schedule: "DW(mon-fri) AND H(9-17) // office hours", onChange: (t) => texts.push(t) });
  eq("blocks drawn", div.querySelectorAll(".tb-blocks__block").length, 2);
  eq("operator select", div.querySelectorAll(".tb-blocks__operator").length, 1);
  eq("spacers", div.querySelectorAll(".tb-blocks__spacer").length, 3);
  eq("the comment is shown above its block", div.querySelector(".tb-blocks__comment-text").value, "office hours");
  eq("the comment is before the block in the page", div.querySelector(".tb-blocks__operand").lastChild.classList.contains("tb-blocks__block"), true);
  eq("no edit, same text", editor.getSchedule(), "DW(mon-fri) AND H(9-17) // office hours");
  {
    const menu = [...div.querySelector(".tb-blocks__spacer .tb-blocks__add").options].map((o) => o.textContent);
    eq("RDM follows DM in the Add block menu", menu.slice(menu.indexOf("DM (day of month)"), menu.indexOf("DM (day of month)") + 2).join(), "DM (day of month),RDM (reversed DM)");
  }
  const op = div.querySelector(".tb-blocks__operator");
  change(op, "OR");
  eq("an edit lays the schedule out", editor.getSchedule(), "DW(mon-fri)\n// office hours\nOR H(9-17)");
  click(button(div, "Join"));
  eq("join writes parentheses", editor.getSchedule(), "(\n  DW(mon-fri)\n  // office hours\n  OR H(9-17)\n)");
  eq("a group is drawn", div.querySelectorAll(".tb-blocks__group").length, 1);
  click(button(div, "NOT"));
  check(editor.getSchedule().startsWith("NOT "), "NOT written: " + editor.getSchedule());
  eq("onChange fires with the text", texts[texts.length - 1], editor.getSchedule());
  // edit the comment
  const note = div.querySelector(".tb-blocks__comment-text");
  change(note, "opening hours");
  check(editor.getSchedule().includes("// opening hours"), "comment edited: " + editor.getSchedule());
  click(div.querySelector(".tb-blocks__comment .tb-blocks__remove"));
  check(!editor.getSchedule().includes("//"), "comment removed: " + editor.getSchedule());
  click(button(div, "Comment"));
  check(editor.getSchedule().includes("//"), "comment added: " + editor.getSchedule());
  change(div.querySelectorAll(".tb-blocks__add")[0], "comment");
  eq("a comment from the add menu", div.querySelectorAll(".tb-blocks__comment").length, 2);
  click(div.querySelector(".tb-blocks__comment .tb-blocks__remove"));
  // toggle a day off
  const tue = [...div.querySelectorAll(".tb-blocks__toggle")].find((b) => b.textContent === "Tue");
  click(tue);
  check(editor.getSchedule().includes("DW(mon, wed-fri)"), "toggle written: " + editor.getSchedule());
  // add a block through a spacer
  const add = div.querySelectorAll(".tb-blocks__add")[0];
  change(add, "ALL");
  check(editor.getSchedule().includes("ALL"), "block added: " + editor.getSchedule());
  editor.setSchedule("H(9");
  check(editor.getError() !== "", "a bad schedule is reported");
  editor.setSchedule("// nothing");
  eq("an empty schedule", div.querySelectorAll(".tb-blocks__block").length, 0);
  change(div.querySelectorAll(".tb-blocks__add")[0], "DW");
  eq("an incomplete block is left out", editor.getSchedule(), "// nothing\nNONE");
  editor.destroy();
  eq("destroy removes the editor", div.children.length, 0);
}

// ---- query editor ----
{
  const div = fresh();
  const seen = [];
  const editor = new ui.TBQueryEditor(div, {
    schedule: "DW(mon-fri)", timeZone: "UTC", locale: "en-US",
    preview: { startDate: date("2023-01-01T00:00:00Z"), tickInterval: 86400, duration: "60D", controls: true },
    onChange: (text, error) => seen.push([text, error]),
  });
  const input = div.querySelector(".tb-query__input");
  eq("text shown", input.value, "DW(mon-fri)");
  check(div.querySelector(".tb-query__highlight").innerHTML.includes('class="tb-tok-block"'), "the text is highlighted");
  eq("a scrubber is shown", div.querySelectorAll("canvas").length, 1);
  eq("controls shown", div.querySelectorAll(".tb-query__field").length, 4);
  const sizes = (root) => [...[...root.querySelectorAll(".tb-query__field")].find((f) => f.textContent.startsWith("Tick size")).querySelectorAll("option")].map((o) => o.value).join();
  eq("the tick sizes offered by default", sizes(div), "60,3600,86400,604800,2592000");
  {
    const other = fresh();
    new ui.TBQueryEditor(other, { schedule: "DW(1)", timeZone: "UTC", preview: { startDate: new Date(Date.UTC(2023, 0, 1)), tickInterval: 86400, tickIntervals: [300, 3600], duration: "1W", controls: true } });
    eq("the tick sizes can be chosen, and the one in use is kept", sizes(other), "300,3600,86400");
  }
  // a tick and columns that cannot be drawn together are fitted to each other
  {
    const other = fresh();
    new ui.TBQueryEditor(other, { schedule: "DW(1)", timeZone: "UTC", preview: { startDate: new Date(Date.UTC(2023, 0, 1)), tickInterval: 3600, columnInterval: 86400, tickIntervals: [60, 300, 3600, 86400], duration: "7D", controls: true } });
    const select = (name) => [...other.querySelectorAll(".tb-query__field")].find((f) => f.textContent.startsWith(name)).querySelector("select");
    const value = (name) => select(name).value;
    eq("nothing is greyed out", [...other.querySelectorAll("option")].filter((o) => o.disabled).length, 0);
    change(select("Tick size"), "300");
    eq("a finer tick moves the columns to an hour", value("Columns"), "3600");
    eq("and keeps the tick", value("Tick size"), "300");
    change(select("Columns"), "86400");
    eq("columns of a day move the tick to the finest that fits", value("Tick size"), "3600");
    eq("and keep the columns", value("Columns"), "86400");
    change(select("Columns"), "604800");
    eq("columns of a week move the tick to a day", value("Tick size"), "86400");
    change(select("Tick size"), "60");
    eq("a minute tick moves the columns to an hour", value("Columns"), "3600");
    change(select("Columns"), "");
    eq("no columns keeps the tick", value("Tick size"), "60");
    eq("a scrubber is still drawn", other.querySelectorAll("canvas").length, 1);
  }
  {
    // no size in the list fits: the tick stays and the scrubber is blank with the reason
    const other = fresh();
    new ui.TBQueryEditor(other, { schedule: "DW(1)", timeZone: "UTC", preview: { startDate: new Date(Date.UTC(2023, 0, 1)), tickInterval: 60, tickIntervals: [60, 300], duration: "1D", controls: true } });
    const columns = [...other.querySelectorAll(".tb-query__field")].find((f) => f.textContent.startsWith("Columns")).querySelector("select");
    change(columns, "86400");
    check(other.querySelector(".tb-query__preview-error").textContent.includes("rows"), "the reason is shown: " + other.querySelector(".tb-query__preview-error").textContent);
    eq("the scrubber stays", other.querySelectorAll("canvas").length, 1);
  }
  const durationField = [...div.querySelectorAll(".tb-query__field")].find((f) => f.textContent.startsWith("Duration")).querySelector("input");
  change(durationField, "1X");
  check(div.querySelector(".tb-query__preview-error").textContent.includes("not a unit"), "a bad duration is explained: " + div.querySelector(".tb-query__preview-error").textContent);
  eq("the scrubber stays, blank, for a bad duration", div.querySelectorAll("canvas").length, 1);
  change([...div.querySelectorAll(".tb-query__field")].find((f) => f.textContent.startsWith("Duration")).querySelector("input"), "1W + 1D");
  eq("a good duration brings the scrubber back", div.querySelectorAll("canvas").length, 1);
  eq("and clears the message", div.querySelector(".tb-query__preview-error").textContent, "");
  change([...div.querySelectorAll(".tb-query__field")].find((f) => f.textContent.startsWith("Columns")).querySelector("select"), "86400");
  eq("columns make a grid", div.querySelectorAll("canvas").length, 1);
  const described = () => div.querySelector(".tb-query__description").textContent;
  eq("the description follows the tabs", [...div.querySelector(".tb-query__tabs").children].map((c) => c.className.split(" ").pop()).join(), "tb-query__tab,tb-query__tab,tb-query__description");
  eq("a description of the schedule", described(), "Mon–Fri");
  const blocksTab = button(div, "Blocks");
  eq("blocks tab usable", blocksTab.disabled, false);
  input.value = "DW(mon-fri) AND";
  input.dispatchEvent(new env.window.Event("input", { bubbles: true }));
  check(div.querySelector(".tb-query__error").textContent !== "", "a parse error is shown");
  eq("no description for an error", described(), "");
  eq("blocks tab disabled", blocksTab.disabled, true);
  eq("the scrubber stays, blank, for a parse error", div.querySelectorAll("canvas").length, 1);
  eq("the preview box is not hidden", div.querySelector(".tb-query__preview").hidden, false);
  eq("onChange reports the error", seen[seen.length - 1][1] === "", false);
  input.value = "DW(mon-fri) AND H(9-17)";
  input.dispatchEvent(new env.window.Event("input", { bubbles: true }));
  eq("valid again", div.querySelector(".tb-query__error").textContent, "");
  eq("scrubber is back", div.querySelectorAll("canvas").length, 1);
  click(blocksTab);
  eq("blocks load from the text", div.querySelectorAll(".tb-blocks__block").length, 2);
  click(button(div.querySelector(".tb-query__blocks"), "Join"));
  eq("an edit with blocks writes the text", input.value, "(\n  DW(mon-fri)\n  AND H(9-17)\n)");
  click(button(div, "Text"));
  eq("text tab shown", div.querySelector(".tb-query__text").hidden, false);
  editor.setPreview(undefined);
  eq("no preview, no scrubber", div.querySelectorAll("canvas").length, 0);
  editor.destroy();
  eq("destroy removes the editor", div.children.length, 0);
}

// the query editor in a form
{
  const form = env.window.document.createElement("form");
  env.window.document.body.append(form);
  const div = env.window.document.createElement("div");
  form.append(div);
  const editor = new ui.TBQueryEditor(div, { schedule: "H(9-11)", name: "schedule", timeZone: "UTC" });
  const sent = () => new env.window.FormData(form).get("schedule");
  const input = div.querySelector(".tb-query__input");
  eq("the text is sent under the name", sent(), "H(9-11)");
  eq("a valid schedule passes the form", form.checkValidity(), true);
  click(div.querySelectorAll(".tb-query__tab")[1]);
  eq("the fields of the blocks are not the form's", [...div.querySelectorAll(".tb-query__blocks select, .tb-query__blocks input")].every((f) => f.form === null), true);
  editor.setSchedule("H(1)");
  eq("setSchedule redraws the open blocks", div.querySelectorAll('.tb-blocks__toggle[aria-pressed="true"]').length, 1);
  eq("and changes what is sent", sent(), "H(1)");
  editor.setSchedule("H(");
  eq("an invalid schedule fails the form", form.checkValidity(), false);
  editor.setSchedule("@a: H(1)\n@b: H(");
  eq("so does a file with a problem", form.checkValidity(), false);
  editor.setOptions({ name: "other" });
  eq("the name can change", input.name, "other");
  editor.destroy();
  form.remove();
}

// a scrubber that cannot be made leaves nothing, and a file starts on its primary query
{
  const div = env.window.document.createElement("div");
  env.window.document.body.append(div);
  const row = new ui.TBScrubRow("", [new ui.TBScrubLayer(new TimeBlocks("H(9)", { timeZone: "UTC" }))]);
  let thrown = false;
  try {
    new ui.TBScrubber(div, { rows: [row], duration: "bogus" });
  } catch {
    thrown = true;
  }
  eq("a bad duration throws", thrown, true);
  eq("and no element is left", div.children.length, 0);
  try {
    new ui.TBCalendar(div, { viewType: "nope" });
  } catch {}
  eq("a calendar that cannot be made leaves nothing", div.children.length, 0);
  const editor = new ui.TBQueryEditor(div, { schedule: "@.primary: @b\n@a: H(1)\n@b: H(2)", timeZone: "UTC" });
  eq("starts on @.primary", editor.getActive(), "b");
  editor.setSchedule("@.primary: @none\n@a: H(1)\n@b: H(2)");
  eq("a primary the file lacks gives the first", editor.getActive(), "a");
  editor.destroy();
  div.remove();
}

console.log(`controls: ${checked} checks, ${failed} failed`);
process.exit(failed ? 1 : 0);
