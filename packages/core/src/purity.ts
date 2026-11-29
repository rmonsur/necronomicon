import ts from "typescript";

export interface ImpurityFinding {
  rule: string;
  line: number;
  detail: string;
}

const IMPURE_MODULES = new Set([
  "fs",
  "net",
  "http",
  "https",
  "child_process",
  "dgram",
  "dns",
  "crypto",
  "tls",
  "os",
  "fs/promises",
]);
const IMPURE_CALLS = new Set(["setTimeout", "setInterval", "setImmediate"]);
const IMPURE_MEMBERS = new Set([
  "Date.now",
  "Math.random",
  "process.env",
  "process.argv",
  "process.platform",
  "process.cwd",
  "process.exit",
  "process.stdin",
  "process.stdout",
  "process.stderr",
  "performance.now",
]);

function lineOf(sf: ts.SourceFile, node: ts.Node): number {
  return sf.getLineAndCharacterOfPosition(node.getStart(sf)).line + 1;
}

function moduleLevelMutableNames(sf: ts.SourceFile): Set<string> {
  const names = new Set<string>();
  for (const stmt of sf.statements) {
    if (!ts.isVariableStatement(stmt)) continue;
    if (stmt.declarationList.flags & ts.NodeFlags.Const) continue;
    for (const d of stmt.declarationList.declarations) {
      if (ts.isIdentifier(d.name)) names.add(d.name.text);
    }
  }
  return names;
}

function isAssignment(node: ts.BinaryExpression): boolean {
  const k = node.operatorToken.kind;
  return k >= ts.SyntaxKind.FirstAssignment && k <= ts.SyntaxKind.LastAssignment;
}

function enclosingFunction(node: ts.Node): boolean {
  for (let p = node.parent; p; p = p.parent) if (ts.isFunctionLike(p)) return true;
  return false;
}

/**
 * Detect I/O, time, randomness, process access and writes to module-level state.
 * Needs parent pointers, so it parses with setParentNodes itself.
 */
export function detectImpurity(source: string, fileName = "legacy.js"): ImpurityFinding[] {
  const sf = ts.createSourceFile(fileName, source, ts.ScriptTarget.Latest, true);
  const mutable = moduleLevelMutableNames(sf);
  const findings: ImpurityFinding[] = [];
  const report = (rule: string, node: ts.Node, detail: string): void => {
    findings.push({ rule, line: lineOf(sf, node), detail });
  };

  const visit = (node: ts.Node): void => {
    if (ts.isCallExpression(node) && ts.isIdentifier(node.expression)) {
      const name = node.expression.text;
      const arg = node.arguments[0];
      if (name === "require" && arg && ts.isStringLiteralLike(arg)) {
        if (IMPURE_MODULES.has(arg.text.replace(/^node:/, ""))) report("io-module", node, arg.text);
      }
      if (IMPURE_CALLS.has(name)) report("timer", node, name);
    }
    if (ts.isImportDeclaration(node) && ts.isStringLiteralLike(node.moduleSpecifier)) {
      if (IMPURE_MODULES.has(node.moduleSpecifier.text.replace(/^node:/, ""))) {
        report("io-module", node, node.moduleSpecifier.text);
      }
    }
    if (ts.isPropertyAccessExpression(node)) {
      const text = node.getText(sf);
      if (IMPURE_MEMBERS.has(text)) report("nondeterministic-or-process", node, text);
    }
    if (
      ts.isNewExpression(node) &&
      node.expression.getText(sf) === "Date" &&
      !node.arguments?.length
    ) {
      report("clock", node, "new Date()");
    }
    if (ts.isBinaryExpression(node) && isAssignment(node) && enclosingFunction(node)) {
      const left = node.left;
      if (ts.isIdentifier(left) && mutable.has(left.text)) {
        report("module-state-write", node, left.text);
      }
      const root = ts.isPropertyAccessExpression(left) ? left.expression.getText(sf) : "";
      if (root === "global" || root === "globalThis")
        report("global-write", node, left.getText(sf));
    }
    ts.forEachChild(node, visit);
  };
  visit(sf);
  return findings.sort((a, b) => a.line - b.line || (a.rule < b.rule ? -1 : 1));
}
