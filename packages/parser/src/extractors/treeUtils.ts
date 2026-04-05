import type Parser from "web-tree-sitter";

export type SyntaxNode = Parser.SyntaxNode;

/** Depth-first walk over named nodes only. */
export function walkNamed(node: SyntaxNode, visit: (n: SyntaxNode) => void): void {
  visit(node);
  for (const c of node.namedChildren) {
    walkNamed(c, visit);
  }
}

/** 1-based inclusive line numbers for shared {@link CodeLocation}. */
export function linesOf(node: SyntaxNode): { startLine: number; endLine: number } {
  return {
    startLine: node.startPosition.row + 1,
    endLine: node.endPosition.row + 1,
  };
}

/** First ancestor matching `predicate`, or `null`. */
export function findAncestor(node: SyntaxNode, predicate: (n: SyntaxNode) => boolean): SyntaxNode | null {
  let p: SyntaxNode | null = node.parent;
  while (p) {
    if (predicate(p)) {
      return p;
    }
    p = p.parent;
  }
  return null;
}

export function isInsideClassBody(node: SyntaxNode): boolean {
  return findAncestor(node, (n) => n.type === "class_definition" || n.type === "class_declaration") !== null;
}
