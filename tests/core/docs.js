// Every schedule in syntax.md's code blocks must parse. An example is the lines
// after its comment lines, up to the next blank line.
const fs = require("fs");
const path = require("path");
const { TimeBlocks } = require("timeblocks");

const text = fs.readFileSync(path.join(__dirname, "../../syntax.md"), "utf8").replace(/\r\n/g, "\n");
const blocks = [...text.matchAll(/```timeblocks\n([\s\S]*?)```/g)].map((m) => m[1]);
let count = 0, failed = 0;
for (const block of blocks) {
  for (const example of block.split(/\n\s*\n/)) {
    const schedule = example.split("\n").filter((line) => line.trim() && !line.trim().startsWith("//")).join("\n");
    if (!schedule) continue;
    count++;
    try {
      new TimeBlocks(schedule);
    } catch (error) {
      failed++;
      console.log(`FAIL syntax.md example ${JSON.stringify(schedule)}: ${error.message}`);
    }
  }
}
if (count === 0) {
  console.log("FAIL no examples found in syntax.md");
  process.exit(1);
}
console.log(`syntax.md: ${count - failed} of ${count} examples parse, ${failed} failed`);
process.exit(failed ? 1 : 0);
