import type {
  ClassEntity,
  FileInfo,
  FunctionEntity,
  GraphEdge,
  GraphNode,
  ImportEntity,
  ProjectGraph,
  VariableEntity,
} from "@openmap/shared";
import { entityId } from "../extractors/entityIds.js";
import { linkMethodsToClasses } from "../extractors/ClassExtractor.js";
import { CallGraphExtractor } from "../extractors/CallGraphExtractor.js";
import type { PendingCallSite } from "../extractors/FunctionExtractor.js";

export interface GraphBuildInput {
  files: Record<string, FileInfo>;
  functions: Record<string, FunctionEntity>;
  classes: Record<string, ClassEntity>;
  variables: Record<string, VariableEntity>;
  imports: Record<string, ImportEntity>;
}

/** Lightweight adjacency view over a {@link ProjectGraph}. */
export class GraphAdjacency {
  private readonly bySource = new Map<string, GraphEdge[]>();
  private readonly byTarget = new Map<string, GraphEdge[]>();

  constructor(graph: ProjectGraph) {
    for (const e of graph.edges) {
      let os = this.bySource.get(e.source);
      if (!os) {
        os = [];
        this.bySource.set(e.source, os);
      }
      os.push(e);
      let ins = this.byTarget.get(e.target);
      if (!ins) {
        ins = [];
        this.byTarget.set(e.target, ins);
      }
      ins.push(e);
    }
  }

  outgoing(id: string): GraphEdge[] {
    return this.bySource.get(id) ?? [];
  }

  incoming(id: string): GraphEdge[] {
    return this.byTarget.get(id) ?? [];
  }
}

export class GraphBuilder {
  static build(input: GraphBuildInput): ProjectGraph {
    const nodes: GraphNode[] = [];
    const edges: GraphEdge[] = [];

    for (const file of Object.values(input.files)) {
      nodes.push({
        id: file.id,
        type: "file",
        label: file.path,
        data: file,
      });

      for (const fnId of file.functions) {
        const fn = input.functions[fnId];
        if (!fn) {
          continue;
        }
        nodes.push({
          id: fn.id,
          type: "function",
          label: fn.name,
          data: fn,
          parentId: file.id,
        });
        edges.push({
          id: `contains:${file.id}:${fn.id}`,
          source: file.id,
          target: fn.id,
          type: "contains",
        });
      }

      for (const cId of file.classes) {
        const cls = input.classes[cId];
        if (!cls) {
          continue;
        }
        nodes.push({
          id: cls.id,
          type: "class",
          label: cls.name,
          data: cls,
          parentId: file.id,
        });
        edges.push({
          id: `contains:${file.id}:${cls.id}`,
          source: file.id,
          target: cls.id,
          type: "contains",
        });
      }

      for (const vId of file.variables) {
        const v = input.variables[vId];
        if (!v) {
          continue;
        }
        nodes.push({
          id: v.id,
          type: "variable",
          label: v.name,
          data: v,
          parentId: file.id,
        });
        edges.push({
          id: `contains:${file.id}:${v.id}`,
          source: file.id,
          target: v.id,
          type: "contains",
        });
      }
    }

    for (const fn of Object.values(input.functions)) {
      for (const calleeId of fn.calls) {
        if (!input.functions[calleeId]) {
          continue;
        }
        edges.push({
          id: `calls:${fn.id}:${calleeId}`,
          source: fn.id,
          target: calleeId,
          type: "calls",
        });
      }
    }

    for (const imp of Object.values(input.imports)) {
      const modId = entityId(["module", imp.fromModule]);
      if (!nodes.some((n) => n.id === modId)) {
        nodes.push({
          id: modId,
          type: "module",
          label: imp.fromModule,
          data: null,
        });
      }
      const file = Object.values(input.files).find((f) => f.path === imp.location.file);
      if (file) {
        edges.push({
          id: `imports:${file.id}:${modId}:${imp.id}`,
          source: file.id,
          target: modId,
          type: "imports",
        });
      }
    }

    return { nodes, edges };
  }
}

export function buildProjectGraph(
  files: Record<string, FileInfo>,
  functions: Record<string, FunctionEntity>,
  classes: Record<string, ClassEntity>,
  imports: Record<string, ImportEntity>,
  variables: Record<string, VariableEntity>,
): { graph: ProjectGraph; adjacency: GraphAdjacency } {
  const graph = GraphBuilder.build({ files, functions, classes, variables, imports });
  return { graph, adjacency: new GraphAdjacency(graph) };
}

/** @param _filePath reserved for future file-scoped heuristics */
export function linkClassMethods(
  classes: ClassEntity[],
  functions: FunctionEntity[],
  _filePath: string,
): void {
  linkMethodsToClasses(classes, functions);
}

export function resolveSameFileCalls(
  functions: FunctionEntity[],
  pendingCalls: Map<string, PendingCallSite[]>,
): void {
  CallGraphExtractor.resolvePendingCalls(functions, pendingCalls);
}
