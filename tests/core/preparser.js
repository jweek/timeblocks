// The preparser beyond the shared cases: merge, last value wins, typed text, and a query read by TimeBlocks.
const { TimeBlocks, TBPreparser, TBError } = require("timeblocks");

let failed = 0;
const eq = (name, got, want) => {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (!ok) {
    failed++;
    console.log(`FAIL ${name}: expected ${JSON.stringify(want)} got ${JSON.stringify(got)}`);
  }
};

const file = TBPreparser.parse("@a: H(9)\n@a.label: First\n@.zone: UTC\n@b: @a AND DW(mon)\n@a.label: Second\n@.zone: America/Chicago");
eq("meta, the last one written wins", file.meta("a", "label"), { value: "Second", row: 5 });
eq("meta, a setting has the name empty", file.meta("", "zone"), { value: "America/Chicago", row: 6 });
eq("meta, a name matches without case", file.meta("A", "label").value, "Second");
eq("meta, nothing written", file.meta("a", "color"), undefined);
eq("indexOf", [file.indexOf("B"), file.indexOf("zzz")], [1, undefined]);
eq("queryAt", [file.queryAt(0), file.queryAt(9)], [" H(9)", undefined]);

// merge adds the entries of another, after these
const left = TBPreparser.parse("@a: H(1)");
const right = TBPreparser.parseInline("@b: @a AND H(2)");
eq("merge, where the new entries are", left.merge(right), { start: 1, end: 2 });
eq("merge, indexes follow", left.entries().map((e) => [e.label, e.index]), [["a", 0], ["b", 1]]);
eq("merge, a reference reaches across", left.expandEntry(1), { text: "( H(1) ) AND H(2)" });
let thrown;
try {
  left.merge(TBPreparser.parseInline("@A: H(3)"));
} catch (error) {
  thrown = error instanceof TBError ? error.message : "wrong error";
}
eq("merge, a name in both throws", thrown, "A is defined twice");
eq("merge, nothing was added", left.entries().length, 2);

// typed text: comments are blanked, references expand
const typed = TBPreparser.parse("@work: DW(mon-fri) AND H(9-17)");
eq("expandText", typed.expandText("@work /* skip */ AND NOT H(12)"), { text: "( DW(mon-fri) AND H(9-17) )            AND NOT H(12)" });
eq("expandText, undefined", typed.expandText("@nope"), { problem: { label: "", row: 1, message: "@nope is not defined" } });
eq("checkText", typed.checkText("@work AND H(9) AND ("), "Unclosed parenthesis at row:1, col:18");

// the expanded text is an ordinary schedule
const tb = new TimeBlocks(typed.expandText("@work AND NOT H(12)").text, { timeZone: "UTC" });
eq("TimeBlocks reads it", [tb.isActive(new Date(Date.UTC(2026, 11, 21, 10))), tb.isActive(new Date(Date.UTC(2026, 11, 21, 12)))], [true, false]);

// astral characters are one character: a comment over them keeps the columns
eq("comment over astral characters", TBPreparser.parse("@a: H(9) // 😀😀").query("a"), " H(9)      ");

// keys, value and setValue
{
  const f = TBPreparser.parse("@a: H(1)\n@a.label: One\n@.zone: UTC\n@b: H(2)");
  f.setValue("@A", "Label", "  Uno ");
  eq("setValue replaces the last value", [f.value("a", "label"), f.keys("a"), f.meta("a", "label").row], ["Uno", ["label"], 2]);
  f.setValue("b", "color", "#fff");
  eq("setValue adds a key", [f.keys("b"), f.value("b", "color")], [["color"], "#fff"]);
  f.setValue("", "x-width", "40");
  eq("setValue on the file", [f.keys(""), f.value("", "x-width")], [["zone", "x-width"], "40"]);
  eq("the queries are unchanged", [f.query("a"), f.problems().length], [" H(1)", 0]);
  const fails = (fn) => { try { fn(); return ""; } catch (e) { return e instanceof TBError ? e.message : "wrong error " + e; } };
  eq("an unknown query", fails(() => f.setValue("zz", "label", "x")), "@zz is not defined");
  eq("a bad key", fails(() => f.setValue("a", "la bel", "x")), 'a key is letters, digits, _ and -: "la bel"');
  eq("a value of two lines", fails(() => f.setValue("a", "label", "x\ny")), "a value is one line");
}

if (failed) {
  console.log(`preparser: ${failed} failed`);
  process.exit(1);
}
console.log("preparser: ok");
