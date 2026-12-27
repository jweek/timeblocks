// The block editor's model reads any schedule and writes it laid out again with the same results
// and the same comments, and every edit gives the schedule its tree describes.
const { TimeBlocks } = require("timeblocks");
const { cases, known } = require("../core/cases");
const load = require("./load");

const { BlockTree } = load("blocktree");
const { EditBlock } = load("editblock");
const { EditGroup } = load("editgroup");

const accepted = (text) => {
  try {
    new TimeBlocks(text);
    return true;
  } catch (error) {
    return false;
  }
};

function results(text) {
  let tb;
  try {
    tb = new TimeBlocks(text, { timeZone: "UTC" });
  } catch (error) {
    return "parse error";
  }
  return [[86400, 800], [3600, 240], [60, 1500], [1, 3700]].map(([tick, count]) => {
    try {
      const bits = tb.getRangeData(new Date(Date.UTC(2023, 0, 1)), tick, count).bits;
      let out = "";
      for (let i = 0; i < count; i++) out += bits.get(i) ? 1 : 0;
      return out;
    } catch (error) {
      return "threw " + error.message;
    }
  }).join("|");
}

// random schedules, the same ones on every run
let seed = 1;
const random = (n) => (seed = (seed * 48271) % 2147483647) % n;
const pick = (list) => list[random(list.length)];
const blocks = ["ALL", "NONE", "DW(1)", "DW(fri-tue)", "DM(28-2, 15)", "RDM(1-7, 15)", "RDM(30-2)", "M(jan, mar-may)", "H(22-2)", "H(9-17, 20)",
  "N(0-30)", "S(5, 58-2)", "Y(2023)", "D(3/5-3/7)", "D(12/30-1/2)", "T(9-10:30)", "R(3D, 1D, 2023/1/1, 4)"];
function expression(depth, list = blocks) {
  const unary = () => {
    const prefix = pick(["", "", "", "NOT "]);
    const nested = depth < 3 && random(4) === 0;
    return prefix + (nested ? "(" + expression(depth + 1, list) + ")" : pick(list));
  };
  let out = unary();
  for (let i = random(3); i > 0; i--) out += " " + pick(["AND", "OR", "+", "-"]) + " " + unary();
  return out;
}

const commented = [
  "// top\nDW(mon) // days\n// hours\nAND H(9)",
  "(H(9) // inner\n) OR H(10) // end",
  "NOT ( // open\n H(1) OR H(2) // two\n // three\n) - DM(1)",
  "H(1) - // after operator\n H(2)",
  "/* top */ DW(mon) /* days */ AND /* a\nb */ H(9) // end",
  "(H(9) /* inner // not a line comment */) OR H(10)",
  "!(!H(9))",
  "NOT NOT H(9)",
  "((H(9)))",
  "  H(9)   &&\tH(10) ||  H(11)  ",
  "H(9) AND H(10) OR H(11) - H(12)",
  "DW ( mon )AND(H(9)OR H(10))",
];
const ignored = new Set(known.filter((k) => k.error).map((k) => k.error));
const schedules = [...cases.map((c) => c[0]), ...commented, ...Array.from({ length: 600 }, () => expression(0))];

let failed = 0;
let checked = 0;
const report = (text, problem) => {
  failed++;
  console.log(`FAIL ${JSON.stringify(text)}: ${problem}`);
};
// the words of the comments, in order, whatever their markers and spacing
const comments = (value) => (value.match(/\/\/[^\r\n]*|\/\*[\s\S]*?\*\//g) || [])
  .map((c) => c.replace(/^\/\/|^\/\*|\*\/$/g, "").replace(/\s+/g, " ").trim()).join("|");

// 1. reading and writing out again
for (const text of schedules) {
  if (ignored.has(text) || !accepted(text)) continue;
  checked++;
  try {
    const out = BlockTree.parse(text).write(accepted);
    if (results(out) !== results(text)) report(text, "different results from " + JSON.stringify(out));
    else if (comments(out) !== comments(text)) report(text, "comments changed: " + JSON.stringify(out));
    else if (BlockTree.parse(out).write(accepted) !== out) report(text, "layout is not stable: " + JSON.stringify(out));
  } catch (error) {
    report(text, error.message);
  }
}
for (const text of ignored) {
  try {
    BlockTree.parse(text);
    report(text, "the block editor should refuse text the library ignores");
  } catch {}
}

// 2. every edit gives the schedule its tree describes. Blocks that are exact for a day tick, so
// that NOT is the opposite of a tick and the tree can be evaluated bit by bit
const dayBlocks = ["ALL", "NONE", "DW(1)", "DW(fri-tue)", "DW(3, 5)", "DM(28-2, 15)", "DM(1-10)", "RDM(1-7)", "M(jan, mar-may)", "M(6-9)", "D(3/5-3/7)", "D(12/30-1/2)", "Y(2023)"];
const dayBits = (text) => {
  const bits = new TimeBlocks(text, { timeZone: "UTC" }).getRangeData(new Date(Date.UTC(2023, 0, 1)), 86400, 800).bits;
  return Array.from({ length: 800 }, (_, i) => bits.get(i) === 1 || bits.get(i) === true);
};
function evaluate(node) {
  let bits;
  if (node instanceof EditGroup) {
    bits = evaluate(node.items[0]);
    node.ops.forEach((op, i) => {
      const next = evaluate(node.items[i + 1]);
      const o = op;
      bits = bits.map((v, k) => (o === "AND" ? v && next[k] : o === "OR" || o === "+" ? v || next[k] : v && !next[k]));
    });
  } else {
    bits = dayBits(node.toText());
  }
  return node.negated ? bits.map((v) => !v) : bits;
}
function nodes(group, list = []) {
  list.push(group);
  for (const item of group.items) item instanceof EditGroup ? nodes(item, list) : list.push(item);
  return list;
}
const edits = [
  ["operator", (t, n) => { const g = pick(n.filter((x) => x instanceof EditGroup && x.ops.length)); const i = random(g.ops.length); t.setOp(g, i, pick(["AND", "OR", "+", "-"])); }],
  ["NOT", (t, n) => t.toggleNot(pick(n.filter((x) => x !== t.root)))],
  ["add", (t, n) => { const g = pick(n.filter((x) => x instanceof EditGroup)); const b = t.addBlock(g, random(g.items.length + 1), "DW"); b.values = [1 + random(7)]; }],
  ["remove", (t, n) => t.remove(pick(n.filter((x) => x !== t.root)))],
  ["move", (t, n) => { const x = pick(n.filter((y) => y !== t.root)); t.move(x, pick([-1, 1])); }],
  ["join", (t, n) => { const g = pick(n.filter((x) => x instanceof EditGroup && x.items.length > 1)); t.join(g, random(g.items.length - 1)); }],
  ["expand", (t, n) => { const g = pick(n.filter((x) => x instanceof EditGroup && t.parentOf(x))); t.expand(g, pick(["left", "right"])); }],
  ["contract", (t, n) => { const g = pick(n.filter((x) => x instanceof EditGroup && t.parentOf(x))); t.contract(g, pick(["left", "right"])); }],
  ["toggle", (t, n) => { const b = pick(n.filter((x) => x instanceof EditBlock && x.type === "DW")); if (b) { b.values = b.values.includes(2) ? b.values.filter((v) => v !== 2) : [...b.values, 2]; } }],
  ["comment", (t, n) => t.addComment(pick(n.filter((x) => x !== t.root)), "note " + random(9))],
];
let edited = 0;
for (let round = 0; round < 1500; round++) {
  const text = expression(0, dayBlocks);
  if (!accepted(text)) continue;
  const [name, apply] = pick(edits);
  const tree = BlockTree.parse(text);
  const all = nodes(tree.root);
  // an edit that needs something the schedule does not have is skipped
  try {
    if ((name === "operator" || name === "join") && !all.some((x) => x instanceof EditGroup && x.items.length > 1)) continue;
    if ((name === "expand" || name === "contract") && !all.some((x) => x instanceof EditGroup && tree.parentOf(x))) continue;
    if (name === "toggle" && !all.some((x) => x instanceof EditBlock && x.type === "DW")) continue;
    if (name === "remove" && all.length < 3) continue;
    apply(tree, all);
    edited++;
    let out = tree.write(accepted);
    let want;
    if (tree.root.items.length === 0) {
      want = new Array(800).fill(false);
      if (out !== "NONE") report(text, `after ${name} (nothing left) wrote ${JSON.stringify(out)}`);
    } else {
      if (!accepted(out)) { report(text, `after ${name} the library rejects ${JSON.stringify(out)}`); continue; }
      want = evaluate(tree.root);
    }
    const got = dayBits(out);
    if (got.some((v, k) => v !== want[k])) report(text, `after ${name} the results differ: ${JSON.stringify(out)}`);
    // writing again gives the same text, and reading it back gives the same results
    const again = BlockTree.parse(out).write(accepted);
    if (again !== out) report(text, `after ${name} the text is not stable: ${JSON.stringify(out)} then ${JSON.stringify(again)}`);
  } catch (error) {
    report(text, `${name}: ${error.message}`);
  }
}

// 3. the layout
const layout = (name, text, expected, edit) => {
  const tree = BlockTree.parse(text);
  if (edit) edit(tree);
  const out = tree.write(accepted);
  if (out !== expected) report(text, `${name}: wrote ${JSON.stringify(out)}`);
  checked++;
};
layout("one line", "dw(mon-fri) and h(9-17) - dm(15)", "DW(mon-fri)\nAND H(9-17)\n- DM(15)");
layout("groups", "NOT (H(9) OR (DM(1) + DM(2))) AND ALL", "NOT (\n  H(9)\n  OR (\n    DM(1)\n    + DM(2)\n  )\n)\nAND ALL");
layout("trailing comment", "H(5) // five", "// five\nH(5)");
layout("comments above", "// a\nDW(mon)   AND /* x */ H(9)  // nine\n   OR   (DM(1) - DM(2)) // tail",
  "// a\nDW(mon)\n// x\n// nine\nAND H(9)\n// tail\nOR (\n  DM(1)\n  - DM(2)\n)");
layout("multi-line comment", "/* one\n two */ H(1)", "/* one\n   two */\nH(1)");
layout("only a comment", "// nothing", "// nothing\nNONE");
layout("empty", "", "NONE");
layout("added comment", "H(1) AND H(2)", "H(1)\n// hello\nAND H(2)", (t) => t.addComment(t.root.items[1], "hello"));
layout("incomplete block keeps its comment", "H(1) AND H(2)", "// kept\nH(1)", (t) => { t.root.items[1].values = []; t.addComment(t.root.items[1], "kept"); t.root.items.reverse(); });
layout("comment from a spacer", "H(1) AND H(2)", "H(1)\n// top\nAND H(2)\n// end", (t) => { t.addCommentAt(t.root, 1, "top"); t.addCommentAt(t.root, 2, "end"); });
layout("comment in an empty schedule", "", "// only\nNONE", (t) => t.addCommentAt(t.root, 0, "only"));
layout("remove takes the comment", "// gone\nH(1) AND H(2)", "H(2)", (t) => t.remove(t.root.items[0]));
layout("remove a group keeps its blocks", "H(1) OR (H(2) AND H(3)) - H(4)", "H(1)\nOR H(2)\nAND H(3)\n- H(4)", (t) => t.remove(t.root.items[1]));
layout("remove a NOT group drops the NOT", "NOT (H(2) AND H(3))", "H(2)\nAND H(3)", (t) => t.remove(t.root.items[0]));
layout("remove a group keeps its comments", "// top\n(H(1) AND H(2)\n// end\n) OR H(3)", "// top\nH(1)\nAND H(2)\n// end\nOR H(3)", (t) => t.remove(t.root.items[0]));
layout("a comment at the end of a group", "(H(1) AND H(2)\n// end\n) OR H(3)", "(\n  H(1)\n  AND H(2)\n  // end\n)\nOR H(3)");

console.log(`block editor: ${checked} schedules written back, ${edited} edits checked, ${failed} failed`);
process.exit(failed ? 1 : 0);
