// Runs cases.js against the built package, as a consumer would load it.
const { TimeBlocks, TBInterval, TBParseError, TBError } = require("timeblocks");
const { MONTH, cases, errors, known } = require("./cases");

function positions(text) {
  if (!text) return [];
  return text.split(",").flatMap((part) => {
    const [from, to = from] = part.split("-").map(Number);
    return Array.from({ length: to - from + 1 }, (_, i) => from + i);
  });
}

/** null when the case passes, otherwise what happened */
function checkCase([schedule, [y, m, d, h = 0, n = 0, s = 0], tick, count, expected]) {
  let tb;
  try {
    tb = new TimeBlocks(schedule, { timeZone: "UTC" });
  } catch (error) {
    return "parse error: " + error.message;
  }
  try {
    const interval = tick === MONTH ? TBInterval.M : tick;
    const bits = tb.getRangeData(new Date(Date.UTC(y, m - 1, d, h, n, s)), interval, count).bits;
    const actual = [];
    for (let i = 0; i < count; i++) if (bits.get(i)) actual.push(i);
    const wanted = positions(expected);
    return actual.join() === wanted.join() ? null : `expected [${wanted}] got [${actual}]`;
  } catch (error) {
    return "threw: " + error.message;
  }
}

function checkError(schedule, expected) {
  try {
    new TimeBlocks(schedule);
  } catch (error) {
    if (!(error instanceof TBParseError && error instanceof TBError)) return "not a TBParseError: " + error;
    if (expected && error.message !== expected) return `expected "${expected}" got "${error.message}"`;
    const { row, colStart, colEnd } = error;
    if (![row, colStart, colEnd].every((n) => Number.isInteger(n) && n >= 1) || colEnd < colStart) {
      return `bad position ${row}:${colStart}-${colEnd}`;
    }
    // the position in the message is the position in the fields
    const written = [...error.message.matchAll(/row:(\d+), col:(\d+)(?:-(\d+))?/g)].pop();
    if (written) {
      const want = [Number(written[1]), Number(written[2]), Number(written[3] ?? written[2])];
      if (want.join() !== [row, colStart, colEnd].join()) return `fields ${row}:${colStart}-${colEnd} do not match the message`;
    }
    return null;
  }
  return "was accepted";
}

let failed = 0;
const report = (name, problem) => {
  if (!problem) return;
  failed++;
  console.log(`FAIL ${JSON.stringify(name)}: ${problem}`);
};
cases.forEach((c) => report(c[0], checkCase(c)));
errors.forEach(([schedule, expected]) => report(schedule, checkError(schedule, expected)));

let stillWrong = 0;
for (const item of known) {
  const name = item.case ? item.case[0] : item.error;
  const problem = item.case ? checkCase(item.case) : checkError(item.error);
  if (problem) {
    stillWrong++;
    console.log(`known ${JSON.stringify(name)}: ${item.reason}`);
  } else {
    console.log(`FIXED ${JSON.stringify(name)}: move it out of the known list`);
  }
}

const total = cases.length + errors.length;
console.log(`\n${total - failed} of ${total} passed, ${failed} failed, ${stillWrong} known failures`);
process.exit(failed ? 1 : 0);
