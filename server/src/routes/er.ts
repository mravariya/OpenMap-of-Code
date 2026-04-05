import type { Request, Response } from "express";
import { Router } from "express";
import { ERService } from "../services/ERService.js";
import { getProjectAnalysis } from "../store/projectStore.js";

export const erRouter = Router();

function routeParamId(value: string | string[] | undefined): string | undefined {
  if (typeof value === "string") {
    return value;
  }
  if (Array.isArray(value)) {
    return value[0];
  }
  return undefined;
}

/**
 * `GET /api/er/:projectId` — detected {@link ERDiagram} (always a full object, never null).
 */
erRouter.get("/:projectId", async (req: Request, res: Response) => {
  const projectId = routeParamId(req.params.projectId);
  if (!projectId) {
    res.status(400).json({ error: "Missing project id." });
    return;
  }
  if (!getProjectAnalysis(projectId)) {
    res.status(404).json({ error: "Unknown project id." });
    return;
  }
  try {
    const diagram = await ERService.buildDiagram(projectId);
    res.json(diagram);
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    res.status(500).json({ error: msg });
  }
});
