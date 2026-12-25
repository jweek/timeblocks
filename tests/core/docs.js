// Every schedule in the documentation must parse: the code blocks of syntax.md, the Examples page, and
// the query sets of the Extended Syntax and Extended Examples pages.
// A schedule in a block is the lines after its comment lines, up to the next blank line.
const fs = require("fs");
const path = require("path");
const { TimeBlocks, TBPreparser } = require("timeblocks");

const read = (...parts) => fs.readFileSync(path.join(__dirname, "../..", ...parts), "utf8").replace(/\r\n/g, "\n");
const site = (name) => read("timeblocks.org", "content", "docs", name);
const blocks = (text, fence) => [...text.matchAll(new RegExp("```" + fence + "\\n([\\s\\S]*?)```", "g"))].map((m) => m[1]);

let count = 0, failed = 0;
const fail = (where, text, message) => {
  failed++;
  console.log(`FAIL ${where} ${JSON.stringify(text)}: ${message}`);
};

const schedules = (where, list) => {
  for (const block of list) {
    for (const example of block.split(/\n\s*\n/)) {
      const schedule = example.split("\n").filter((line) => line.trim() && !line.trim().startsWith("//")).join("\n");
      if (!schedule) continue;
      count++;
      try {
        new TimeBlocks(schedule);
      } catch (error) {
        fail(where, schedule, error.message);
      }
    }
  }
};

// a query set: no problems, and every query is a schedule once its references are expanded
const sets = (where, list) => {
  for (const block of list) {
    count++;
    const file = TBPreparser.parse(block);
    const problems = file.check();
    if (problems.length) {
      fail(where, block.split("\n")[0], problems[0].message);
      continue;
    }
    for (const entry of file.entries()) {
      try {
        new TimeBlocks(file.expandEntry(entry.index).text);
      } catch (error) {
        fail(where, entry.label, error.message);
      }
    }
  }
};

const syntax = blocks(read("syntax.md"), "timeblocks");
if (syntax.length === 0) fail("syntax.md", "", "no code blocks found");
schedules("syntax.md", syntax);
// the public repository holds the packages without the site
if (fs.existsSync(path.join(__dirname, "../../timeblocks.org"))) {
  const examples = blocks(site("examples.md"), "tb edit");
  if (examples.length < 20) fail("examples.md", "", "too few examples found");
  schedules("examples.md", examples);
  sets("extended-examples.md", blocks(site("extended-examples.md"), "tb edit"));
  sets("extended-syntax.md", blocks(site("extended-syntax.md"), "tb edit"));
}

console.log(`docs: ${count - failed} of ${count} examples parse, ${failed} failed`);
process.exit(failed ? 1 : 0);
