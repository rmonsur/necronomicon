import ts from "typescript";
import { sha256Hex } from "./sha256.js";

function hasNumericOperator(node: ts.Node): node is ts.Node & { operator: number } {
  return "operator" in node && typeof (node as { operator?: unknown }).operator === "number";
}

function emit(node: ts.Node, sf: ts.SourceFile, out: string[]): void {
  out.push(ts.SyntaxKind[node.kind] ?? String(node.kind));
  if (hasNumericOperator(node)) out.push(`op${node.operator}`);
  if (ts.isVariableDeclarationList(node)) {
    out.push(`flags${node.flags & (ts.NodeFlags.Let | ts.NodeFlags.Const)}`);
  }
  let hasChildren = false;
  out.push("(");
  ts.forEachChild(node, (child) => {
    hasChildren = true;
    emit(child, sf, out);
  });
  if (!hasChildren) out.push(JSON.stringify(node.getText(sf)));
  out.push(")");
}

/** Trivia-free canonical form of a subtree. Comments and whitespace never appear. */
export function canonicalize(node: ts.Node, sf: ts.SourceFile): string {
  const out: string[] = [];
  emit(node, sf, out);
  return out.join(" ");
}

export function hashNode(node: ts.Node, sf: ts.SourceFile): string {
  return sha256Hex(canonicalize(node, sf));
}
