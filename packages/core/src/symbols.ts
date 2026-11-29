import ts from "typescript";
import { hashNode } from "./normalize.js";
import { parseSource } from "./parse.js";

export type SymbolKind = "function" | "class" | "method" | "variable" | "export" | "expression";

export interface SymbolRecord {
  file: string;
  name: string;
  kind: SymbolKind;
  startLine: number;
  endLine: number;
  hash: string;
}

interface Collector {
  file: string;
  sf: ts.SourceFile;
  records: SymbolRecord[];
}

function add(c: Collector, name: string, kind: SymbolKind, node: ts.Node): void {
  const start = c.sf.getLineAndCharacterOfPosition(node.getStart(c.sf)).line + 1;
  const end = c.sf.getLineAndCharacterOfPosition(node.getEnd()).line + 1;
  c.records.push({
    file: c.file,
    name,
    kind,
    startLine: start,
    endLine: end,
    hash: hashNode(node, c.sf),
  });
}

function memberName(member: ts.ClassElement, sf: ts.SourceFile): string | undefined {
  if (ts.isConstructorDeclaration(member)) return "constructor";
  if (!member.name) return undefined;
  return member.name.getText(sf);
}

function addClassMembers(c: Collector, className: string, node: ts.ClassDeclaration): void {
  for (const member of node.members) {
    const name = memberName(member, c.sf);
    if (name !== undefined) add(c, `${className}.${name}`, "method", member);
  }
}

/** Dotted target of `a.b.c = ...` assignments, e.g. `module.exports` or `exports.parse`. */
function assignmentTarget(stmt: ts.ExpressionStatement, sf: ts.SourceFile): string | undefined {
  const expr = stmt.expression;
  if (!ts.isBinaryExpression(expr)) return undefined;
  if (expr.operatorToken.kind !== ts.SyntaxKind.EqualsToken) return undefined;
  const left = expr.left.getText(sf).replace(/\s+/g, "");
  return /^(module\.exports|exports\.[\w$]+)/.test(left) ? left : undefined;
}

function visitStatement(c: Collector, stmt: ts.Statement, counters: { expr: number }): void {
  if (ts.isFunctionDeclaration(stmt)) {
    add(c, stmt.name?.text ?? "default", "function", stmt);
  } else if (ts.isClassDeclaration(stmt)) {
    const name = stmt.name?.text ?? "default";
    add(c, name, "class", stmt);
    addClassMembers(c, name, stmt);
  } else if (ts.isVariableStatement(stmt)) {
    for (const decl of stmt.declarationList.declarations) {
      add(c, decl.name.getText(c.sf), "variable", decl);
    }
  } else if (ts.isExportAssignment(stmt)) {
    add(c, "default", "export", stmt);
  } else if (ts.isExpressionStatement(stmt)) {
    const target = assignmentTarget(stmt, c.sf);
    if (target !== undefined) add(c, target, "export", stmt);
    else add(c, `expr:${counters.expr++}`, "expression", stmt);
  }
}

function byNameThenLine(a: SymbolRecord, b: SymbolRecord): number {
  if (a.name !== b.name) return a.name < b.name ? -1 : 1;
  return a.startLine - b.startLine;
}

/** Top-level symbols (plus class members) with per-symbol hashes, sorted by name then line. */
export function extractSymbols(file: string, text: string): SymbolRecord[] {
  const sf = parseSource(file, text);
  const collector: Collector = { file, sf, records: [] };
  const counters = { expr: 0 };
  for (const stmt of sf.statements) visitStatement(collector, stmt, counters);
  return collector.records.sort(byNameThenLine);
}
