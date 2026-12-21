// Checks the object model rules on every file in src/lib and ui/src: one class per file, named after the file,
// and no top-level function or variable.
const fs = require("fs");
const path = require("path");
const ts = require("typescript");

const roots = [path.join(__dirname, "..", "..", "src", "lib"), path.join(__dirname, "..", "..", "ui", "src")];

function files(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return files(full);
    return entry.name.endsWith(".ts") ? [full] : [];
  });
}

function problems(file) {
  const text = fs.readFileSync(file, "utf8");
  const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true);
  const found = [];
  const classes = [];
  const base = path.basename(file, ".ts");
  for (const node of source.statements) {
    const declared = (node.modifiers || []).some((m) => m.kind === ts.SyntaxKind.DeclareKeyword);
    if (declared) continue;
    if (ts.isClassDeclaration(node)) classes.push(node.name ? node.name.text : "(anonymous)");
    else if (ts.isFunctionDeclaration(node)) found.push(`function ${node.name ? node.name.text : "(anonymous)"}`);
    else if (ts.isVariableStatement(node)) {
      for (const d of node.declarationList.declarations) found.push(`variable ${d.name.getText(source)}`);
    }
  }
  if (classes.length > 1) found.push(`${classes.length} classes: ${classes.join(", ")}`);
  for (const name of classes) {
    if (name.toLowerCase() !== base) found.push(`class ${name} is not named after the file`);
  }
  return found;
}

let wrong = 0;
let clean = 0;
const everyFile = roots.flatMap((root) => files(root).map((file) => [root, file]));
for (const [root, file] of everyFile.sort((a, b) => a[1].localeCompare(b[1]))) {
  // the barrels that name what a package exports hold no class
  if (/^index.*\.ts$/.test(path.basename(file))) continue;
  const rel = path.relative(root, file).split(path.sep).join("/");
  const found = problems(file);
  if (found.length) {
    wrong++;
    console.log(`FAIL ${rel}: ${found.join("; ")}`);
  } else if (!found.length) {
    clean++;
  }
  if (process.argv.includes("--report") && found.length) console.log(`  ${rel}: ${found.join("; ")}`);
}
console.log(`structure: ${clean} files follow the rules, ${wrong} wrong`);
process.exit(wrong ? 1 : 0);
