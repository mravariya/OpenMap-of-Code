import type { GraphEdge, ProjectGraph } from "@openmap/shared";
import { GraphAdjacency } from "./GraphBuilder.js";

export class GraphQuery {
  static neighbors(graph: ProjectGraph, id: string): { in: GraphEdge[]; out: GraphEdge[] } {
    const a = new GraphAdjacency(graph);
    return { in: a.incoming(id), out: a.outgoing(id) };
  }
}

export function neighbors(graph: ProjectGraph, id: string): { in: GraphEdge[]; out: GraphEdge[] } {
  return GraphQuery.neighbors(graph, id);
}
