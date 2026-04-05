import { readFile } from "node:fs/promises";
import path from "node:path";
import type { ERDiagram } from "@openmap/shared";
import {
  detectSchemaInProject,
  emptyRawSchema,
  toErDiagram,
} from "@openmap/parser";
import { getProjectAnalysis } from "../store/projectStore.js";

const MAX_BYTES = 1024 * 1024;

function isSchemaCandidateFile(relPath: string, hasLanguage: boolean): boolean {
  if (hasLanguage) {
    return true;
  }
  return /\.(prisma|sql|ddl)$/i.test(relPath);
}

export class ERService {
  /**
   * Detects ORM / SQL schema from on-disk project files and returns a complete {@link ERDiagram}
   * (never `null` — empty diagrams use `mermaidSyntax: ""`).
   */
  static async buildDiagram(projectId: string): Promise<ERDiagram> {
    const analysis = getProjectAnalysis(projectId);
    if (!analysis) {
      return toErDiagram(emptyRawSchema("inferred"));
    }

    const inputs: { relativePath: string; source: string; language: import("@openmap/shared").SupportedLanguage | null }[] =
      [];

    for (const f of Object.values(analysis.files)) {
      if (!isSchemaCandidateFile(f.path, f.language !== null)) {
        continue;
      }
      if (f.sizeBytes > MAX_BYTES) {
        continue;
      }
      const abs = path.join(analysis.root, f.path);
      const source = await readFile(abs, "utf8").catch(() => "");
      if (!source) {
        continue;
      }
      inputs.push({
        relativePath: f.path,
        source,
        language: f.language,
      });
    }

    const raw = detectSchemaInProject(inputs);
    return toErDiagram(raw);
  }
}
