import ts from "typescript";
import { parseSource } from "./parse.js";

export interface FirewallFinding {
  kind: "import" | "export-from" | "require" | "dynamic-import" | "non-literal-specifier";
  specifier: string;
  line: number;
}

export interface FirewallReport {
  legacyImports: number;
  findings: FirewallFinding[];
}

function pointsAtLegacy(specifier: string): boolean {
  return specifier.split(/[\\/]/).some((segment) => segment === "legacy");
}

function lineOf(sf: ts.SourceFile, node: ts.Node): number {
  return sf.getLineAndCharacterOfPosition(node.getStart(sf)).line + 1;
}

function checkSpecifier(
  sf: ts.SourceFile,
  node: ts.Node,
  kind: FirewallFinding["kind"],
  arg: ts.Expression | undefined,
  out: FirewallFinding[],
): void {
  if (!arg) return;
  if (ts.isStringLiteralLike(arg)) {
    if (pointsAtLegacy(arg.text)) out.push({ kind, specifier: arg.text, line: lineOf(sf, node) });
  } else {
    // A computed specifier cannot be proven clean, so it counts against the rewrite.
    out.push({ kind: "non-literal-specifier", specifier: arg.getText(sf), line: lineOf(sf, node) });
  }
}

function visit(sf: ts.SourceFile, node: ts.Node, out: FirewallFinding[]): void {
  if (ts.isImportDeclaration(node)) {
    checkSpecifier(sf, node, "import", node.moduleSpecifier, out);
  } else if (ts.isExportDeclaration(node) && node.moduleSpecifier) {
    checkSpecifier(sf, node, "export-from", node.moduleSpecifier, out);
  } else if (ts.isCallExpression(node)) {
    if (node.expression.kind === ts.SyntaxKind.ImportKeyword) {
      checkSpecifier(sf, node, "dynamic-import", node.arguments[0], out);
    } else if (ts.isIdentifier(node.expression) && node.expression.text === "require") {
      checkSpecifier(sf, node, "require", node.arguments[0], out);
    }
  } else if (
    ts.isImportEqualsDeclaration(node) &&
    ts.isExternalModuleReference(node.moduleReference)
  ) {
    checkSpecifier(sf, node, "require", node.moduleReference.expression, out);
  }
  ts.forEachChild(node, (child) => visit(sf, child, out));
}

/** Clean-room firewall: counts imports of anything under a `legacy` path (R4.1-R4.3). */
export function firewall(modernSource: string, fileName = "modern.ts"): FirewallReport {
  const sf = parseSource(fileName, modernSource);
  const findings: FirewallFinding[] = [];
  visit(sf, sf, findings);
  return { legacyImports: findings.length, findings };
}
