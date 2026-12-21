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

const examples = [
  ["DW(mon-fri) AND T(9-17)", "Mon–Fri 9–17"],
  ["DW(1-5) AND T(9-17) - T(12-13)", "Mon–Fri 9–17 except 12–13"],
  ["DW(mon,wed,fri) AND M(jan,mar)", "Mon, Wed, Fri in Jan, Mar"],
  ["DW(1-5) AND Y(2023) - M(7)", "Mon–Fri 2023 except Jul"],
  ["DW(1-5) AND T(9-17) - D(12/25) - D(1/1)", "Mon–Fri 9–17 except Dec 25, Jan 1"],
  ["(DW(1,3) OR DW(5)) AND T(13-14)", "Mon, Wed, Fri 13–14"],
  ["DW(1,2,3)", "Mon–Wed"],
  ["DW(1,2)", "Mon, Tue"],
  ["DW(6-2)", "Sat–Tue"],
  ["ALL - DW(6,7)", "always except Sat, Sun"],
  ["ALL AND DW(1)", "Mon"],
  ["NONE OR DW(1)", "Mon"],
  ["DW(1) AND NONE", "never"],
  ["NOT ALL", "never"],
  ["NOT NONE", "always"],
  ["ALL", "always"],
  ["NONE", "never"],
  ["T(22-6)", "22–6"],
  ["H(22-2)", "22–2"],
  ["H(9)", "9–10"],
  ["H(0-24)", "0–24"],
  ["H(9-9)", "9–10"],
  ["H(9) OR H(11-13)", "9–10, 11–13"],
  ["T(9-10:30, 11:45:15)", "9–10:30, 11:45:15"],
  ["T(9:30)", "9:30"],
  ["T(9:30-9:30)", "9:30"],
  ["T(9:05-9:45)", "9:05–9:45"],
  ["N(5)", "min 5"],
  ["N(0-30)", "min 0–29"],
  ["S(15)", "sec 15"],
  ["DM(25)", "day 25"],
  ["DM(1-5, 15)", "days 1–5, 15"],
  ["M(mar)", "Mar"],
  ["M(11-2)", "Nov–Feb"],
  ["Y(2023)", "2023"],
  ["Y(2025-2026)", "2025, 2026"],
  ["D(3/5-3/7)", "Mar 5–7"],
  ["D(4/12-5/3)", "Apr 12–May 3"],
  ["D(4/12-2023/4/15)", "2023-04-12–2023-04-15"],
  ["D(2023/3)", "Mar 2023"],
  ["D(2023/1/5)", "2023-01-05"],
  ["D(12/25, 1/1, 7/4)", "Jan 1, Jul 4, Dec 25"],
  ["M(nov) AND DW(thu) AND DM(1-7)", "1st Thu in Nov"],
  ["M(nov) AND DW(thu) AND DM(22-28)", "4th Thu in Nov"],
  ["M(nov) AND DW(thu) AND DM(25-31)", "last Thu in Nov"],
  ["DW(thu, fri) AND DM(22-28)", "Thu, Fri days 22–28"],
  ["RDM(1)", "last day"],
  ["RDM(2)", "2nd last day"],
  ["RDM(3)", "3rd last day"],
  ["RDM(11)", "11th last day"],
  ["RDM(21)", "21st last day"],
  ["RDM(1-3)", "last 3 days"],
  ["RDM(2-4)", "2nd last to 4th last day"],
  ["RDM(1,3)", "last day, 3rd last day"],
  ["DW(fri) AND RDM(1-7)", "last Fri"],
  ["DW(fri) AND RDM(8-14)", "2nd last Fri"],
  ["DW(fri) AND RDM(15-21)", "3rd last Fri"],
  ["DW(fri) AND RDM(22-28)", "4th last Fri"],
  ["M(nov) AND DW(thu) AND RDM(1-7)", "last Thu in Nov"],
  ["DW(fri) AND RDM(1-3)", "Fri last 3 days"],
  ["DW(thu, fri) AND RDM(1-7)", "Thu, Fri last 7 days"],
  ["DM(1-7) AND RDM(1-7)", "days 1–7 last 7 days"],
  ["DW(fri) AND DM(1-7) AND RDM(1-7)", "Fri days 1–7 last 7 days"],
  ["DW(mon-fri) AND M(jan) AND Y(2023) AND T(9-17)", "Mon–Fri in Jan 2023 9–17"],
  ["T(9-17) AND DW(1-5)", "Mon–Fri 9–17"],
  ["R(2W, 1D, 2023/1/2)", "every 2 weeks for 1 day from 2023-01-02"],
  ["R(1Y, 2D, 2/27)", "every year for 2 days from Feb 27"],
  ["R(1D, 2H, 3/5)", "every day for 2 hours from Mar 5 each year"],
  ["R(3D, 1N, 2023/1/1 10:00, 5)", "every 3 days for 1 min from 2023-01-01 10:00, 5 times"],
  ["R(3D, 1N, 2023/1/1 10:00, -5)", "every 3 days for 1 min from 2023-01-01 10:00, 5 times ending at 2023-01-01 10:00"],
  ["R(5 hours, 20 minutes, 9:00)", "every 5 hours for 20 min from 9:00 each day"],
  ["NOT (DW(6,7) OR D(12/25))", "not (Sat, Sun or Dec 25)"],
  ["NOT DW(6,7)", "not Sat, Sun"],
  ["NOT (DW(1) AND T(9-17))", "not (Mon 9–17)"],
  ["DW(1-5) AND NOT (T(12-13) OR T(15-16))", "Mon–Fri except 12–13, 15–16"],
  ["DW(1-5) - (DW(1) AND T(9-10))", "Mon–Fri except (Mon 9–10)"],
  ["(M(jan) OR DW(mon)) AND T(9-17)", "(Jan or Mon) and 9–17"],
  ["DW(1) OR M(3)", "Mon or Mar"],
  ["DW(1) OR M(3) OR D(1/1)", "Mon or Mar or Jan 1"],
  ["DW(1) OR DW(2) OR M(3) - D(1/1)", "(Mon, Tue or Mar) except Jan 1"],
  ["DW(mon) // comment\n AND /* c */ T(9-17)", "Mon 9–17"],
];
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

// every example of syntax.md is described, and never as the fallback
{
  const text = fs.readFileSync(path.join(__dirname, "../../syntax.md"), "utf8").replace(/\r\n/g, "\n");
  const blocks = [...text.matchAll(/```timeblocks\n([\s\S]*?)```/g)].map((m) => m[1]);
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
  check("syntax.md has examples", count > 20, String(count));
}

// random schedules of simple blocks are described, deterministically, and comments change nothing
{
  let seed = 11;
  const random = (n) => (seed = (seed * 48271) % 2147483647) % n;
  const blocks = ["DW(1-5)", "DW(6,7)", "DM(1-7)", "M(jan,mar)", "Y(2023)", "H(9-17)", "T(9:30-10)", "N(0-30)", "S(5)", "D(12/25)", "R(2D, 1H, 2023/1/1)", "ALL", "NONE"];
  const operators = ["AND", "OR", "-", "+"];
  const build = (depth) => {
    let text = blocks[random(blocks.length)];
    if (random(5) === 0) text = "NOT " + (random(2) ? "(" + text + ")" : text);
    for (let i = random(3); i > 0; i--) {
      const right = depth > 0 && random(3) === 0 ? "(" + build(depth - 1) + ")" : blocks[random(blocks.length)];
      text += " " + operators[random(operators.length)] + " " + right;
    }
    return text;
  };
  let bad = "";
  for (let i = 0; i < 400 && !bad; i++) {
    const query = build(2);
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
