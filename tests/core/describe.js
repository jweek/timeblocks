// describe() writes a short English description from the schedule as written. A description that
// still holds a block such as DW( is the fallback, which means the walk failed.
const fs = require("fs");
const path = require("path");
const { TimeBlocks } = require("timeblocks");

let checked = 0;
let failed = 0;
const check = (name, ok, detail = "") => {
  checked++;
  if (!ok) {
    failed++;
    console.log(`FAIL ${name} ${detail}`);
  }
};
const describe = (q, options) => new TimeBlocks(q).describe(options);
const isFallback = (text) => /\b(DW|RDM|DM|[HNSTDMYR])\(/i.test(text);

const { examples, generated } = require("./describecases");
for (const [query, want] of examples) {
  let got;
  try {
    got = describe(query);
  } catch (error) {
    got = "threw " + error.message;
  }
  check(query, got === want, `\n  got  ${got}\n  want ${want}`);
}

// the locale of the names
check("a locale gives its names", describe("DW(mon-fri) AND M(mar)", { locale: "de-DE" }).includes("Mo"), describe("DW(mon-fri) AND M(mar)", { locale: "de-DE" }));
check("the default is en-US whatever the machine uses", describe("M(mar)") === "Mar");

// every example of syntax.md and of the site's Examples page is described, and never as the fallback
{
  const blocks = [];
  // the public repository holds the packages without the site
  for (const [file, fence] of [["syntax.md", "timeblocks"], ["timeblocks.org/content/docs/examples.md", "tb edit"]]) {
    const at = path.join(__dirname, "../..", file);
    if (!fs.existsSync(at)) continue;
    const text = fs.readFileSync(at, "utf8").replace(/\r\n/g, "\n");
    blocks.push(...[...text.matchAll(new RegExp("```" + fence + "\\n([\\s\\S]*?)```", "g"))].map((m) => m[1]));
  }
  let count = 0;
  for (const block of blocks) {
    for (const example of block.split(/\n\s*\n/)) {
      const schedule = example.split("\n").filter((line) => line.trim() && !line.trim().startsWith("//")).join("\n");
      if (!schedule) continue;
      count++;
      const first = describe(schedule);
      check(`syntax.md ${JSON.stringify(schedule)} is described`, first.length > 0 && !isFallback(first), first);
      check(`syntax.md ${JSON.stringify(schedule)} is described the same twice`, first === describe(schedule));
    }
  }
  check("there are examples", count > 5, String(count));
}

// random schedules of simple blocks are described, deterministically, and comments change nothing
{
  let bad = "";
  for (const query of generated()) {
    if (bad) break;
    let parsed = null;
    try {
      parsed = new TimeBlocks(query);
    } catch {
      continue;
    }
    const text = parsed.describe();
    const spaced = new TimeBlocks(query.replace(/ (AND|OR|-|\+) /g, " /* b */ $1 // a\n ")).describe();
    if (!text || isFallback(text)) bad = `${query} -> ${text}`;
    else if (text !== parsed.describe() || text !== spaced) bad = `${query} -> ${text} / ${spaced}`;
  }
  check("random schedules are described the same, with comments or not", bad === "", bad);
}

console.log(`describe: ${checked - failed} of ${checked} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
