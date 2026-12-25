// The stylesheet documents and defines every class and variable the controls use, keeps its colors
// in the variable rules, and the code never writes a style attribute.
const fs = require("fs");
const path = require("path");

const src = path.join(__dirname, "../../ui/src");
const css = fs.readFileSync(path.join(__dirname, "../../ui/css/timeblocks-ui.css"), "utf8").replace(/\r\n/g, "\n");
const code = fs.readdirSync(src).filter((f) => f.endsWith(".ts")).map((f) => [f, fs.readFileSync(path.join(src, f), "utf8")]);

let failed = 0;
let checked = 0;
const report = (message) => { failed++; console.log("FAIL " + message); };
const check = (ok, message) => { checked++; if (!ok) report(message); };

const header = css.slice(0, css.indexOf("*/") + 2);
const body = css.slice(header.length);

// names used in the code. A name that ends in - or __ is the start of a dynamic one
const used = new Set();
const variables = new Set();
for (const [, text] of code) {
  for (const m of text.matchAll(/(?<![\w-])(tb-[a-z0-9_-]*[a-z0-9])(?![\w-])/g)) used.add(m[1]);
  for (const m of text.matchAll(/--tb-[a-z0-9-]*[a-z0-9](?![\w-])/g)) variables.add(m[0]);
}
const dynamic = [];
for (const name of [...used]) {
  if (/^tb-(sched|tok|calendar__|blocks__toggles)/.test(name) && name.endsWith("-")) used.delete(name);
}
const classes = [...used].filter((n) => !n.endsWith("-") && !n.endsWith("__") && !["tb-active", "tb-bg", "tb-font", "tb-font-size", "tb-footer-bg", "tb-footer-text", "tb-grid", "tb-inactive", "tb-text", "tb-scroll-handle", "tb-scroll-track", "tb-sched"].includes(n));
// the dynamic ones
for (const n of [6, 7, 10, 12]) classes.push("tb-blocks__toggles--" + n);
for (const v of ["year", "month", "week", "day", "hour"]) classes.push("tb-calendar__" + v);
for (const k of ["comment", "date", "time", "unit", "number", "alias", "block", "operator", "separator", "header", "ref", "metakey", "metavalue"]) {
  classes.push("tb-tok-" + k);
  variables.add("--tb-tok-" + k);
}
const allClasses = [...new Set(classes)].filter((c) => !/^tb-(calendar__|blocks__toggles--|tok-)$/.test(c));

for (const name of allClasses) {
  check(new RegExp("(?<![\\w-])" + name + "(?![\\w-])").test(header), `class ${name} is not documented in the header`);
  const hooks = header.slice(header.indexOf("HOOKS"));
  const hasRule = new RegExp("\\." + name + "(?![\\w-])").test(body);
  const isHook = new RegExp("(?<![\\w-])" + name + "(?![\\w-])").test(hooks);
  check(hasRule !== isHook, hasRule ? `class ${name} has a rule and is listed as a hook` : `class ${name} has no rule and is not listed as a hook`);
}
const documented = [...header.matchAll(/(?<![\w-])tb-[a-z0-9_-]*[a-z0-9]/g)].map((m) => m[0]);
for (const name of new Set(documented)) {
  if (/^tb-(blocks__toggles--\d+)$/.test(name) || allClasses.includes(name)) continue;
  if (name === "tb-sched" ) continue;
  check(false, `${name} is documented but not used`);
}

for (const name of [...variables].filter((v) => v !== "--tb-sched-")) {
  check(new RegExp(name + "\\s", "").test(header), `${name} is not documented in the header`);
  check(new RegExp(name + ":").test(body), `${name} is not defined`);
}
check(/--tb-sched-<type>/.test(header), "--tb-sched-<type> is not documented");
for (const name of header.matchAll(/--tb-[a-z0-9-]*[a-z0-9]/g)) {
  if (name[0] === "--tb-sched-") continue;
  check(variables.has(name[0]) || /^--tb-(surface|border|muted|error|accent|accent-text|focus|hover|disabled|active-text|font-mono|radius|gap|tok-[a-z]+|blk-[a-z]+)$/.test(name[0]) || /^--tb-sched/.test(name[0]), `${name[0]} is documented but not used`);
}

// colors only in the three variable rules
const withoutVariableRules = body
  .replace(/:where\(:root\),\s*:where\(\[data-theme="light"\]\)\s*\{[^}]*\}/, "")
  .replace(/@media \(prefers-color-scheme: dark\)\s*\{[\s\S]*?\n\}\n/, "")
  .replace(/:where\(\[data-theme="dark"\]\)\s*\{[^}]*\}/, "");
check(!/#[0-9a-f]{3,8}\b|rgba?\(|hsla?\(/i.test(withoutVariableRules), "a color literal is outside the variable rules");
check(!/\b(white|black|red|green|blue|gray|grey|yellow|orange|purple)\b\s*[;}]/.test(withoutVariableRules), "a named color is outside the variable rules");
check(/prefers-color-scheme: dark/.test(css) && /data-theme="dark"/.test(css) && /data-theme="light"/.test(css), "light and dark are not both defined");

for (const [file, text] of code) {
  check(!/\bstyle\s*=\s*["'`]|setAttribute\(\s*["']style["']|\.style\.cssText|\.style\s*=\s*|innerHTML\s*=[^;]*style/.test(text), `${file} writes a style attribute`);
  check(!/#[0-9a-fA-F]{6}\b|rgba?\(/.test(text.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "")) || ["tbscrubber.ts", "scrubblend.ts", "querypalette.ts"].includes(file), `${file} holds a color literal`);
}
// the looks: optional files that restyle the block editor under data-tb-look="<name>"
for (const name of ["corporate", "playground"]) {
  const file = `timeblocks-ui-${name}.css`;
  const look = fs.readFileSync(path.join(__dirname, "../../ui/css", file), "utf8").replace(/\r\n/g, "\n");
  const lookHeader = look.slice(0, look.indexOf("*/") + 2);
  const lookBody = look.slice(lookHeader.length);
  check(lookHeader.includes(`data-tb-look="${name}"`), `${file} does not document its attribute`);
  check(/Light and dark follow/.test(lookHeader), `${file} does not say how light and dark work`);
  // every selector starts at the attribute, so nothing changes without it
  const selectors = lookBody.replace(/\/\*[\s\S]*?\*\//g, "").replace(/@media[^{]*\{/g, "").replace(/\{[^{}]*\}/g, "|").split("|").map((s) => s.trim()).filter(Boolean);
  for (const selector of selectors.flatMap((s) => s.split(","))) {
    check(selector.includes(`[data-tb-look="${name}"]`), `${file}: the selector "${selector.trim()}" does not start at the attribute`);
  }
  // the classes are ones timeblocks-ui.css documents
  for (const m of new Set([...lookBody.matchAll(/\.(tb-[a-z0-9_-]*[a-z0-9])/g)].map((m) => m[1]))) {
    check(new RegExp("(?<![\\w-])" + m + "(?![\\w-])").test(header), `${file}: class ${m} is not documented in timeblocks-ui.css`);
  }
  // colors only in the variable rules: a rule that holds nothing but custom properties
  const withoutVariableRules = lookBody.replace(/\{\s*(--[\w-]+:[^;{}]+;\s*)+\}/g, "{}");
  check(!/#[0-9a-f]{3,8}\b|rgba?\(|hsla?\(/i.test(withoutVariableRules), `${file}: a color literal is outside the variable rules`);
  check(!/\b(white|black|red|green|blue|gray|grey|yellow|orange|purple)\b\s*[;}]/.test(withoutVariableRules), `${file}: a named color is outside the variable rules`);
  check(/prefers-color-scheme: dark/.test(look) && /data-theme="dark"/.test(look) && /data-theme="light"/.test(look), `${file}: light and dark are not both defined`);
  // every variable it sets is one timeblocks-ui.css defines
  for (const m of new Set([...lookBody.matchAll(/(--tb-[a-z0-9-]*[a-z0-9]):/g)].map((m) => m[1]))) {
    check(new RegExp(m + ":").test(body) || new RegExp(m + "\\s").test(lookHeader), `${file}: ${m} is neither a variable of timeblocks-ui.css nor documented in its own header`);
  }
}
console.log(`stylesheet: ${checked} checks, ${failed} failed`);
process.exit(failed ? 1 : 0);
