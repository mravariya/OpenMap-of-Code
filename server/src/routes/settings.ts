import type { AIProviderConfig } from "@openmap/shared";
import type { Request, Response } from "express";
import { Router } from "express";
import { isValidProviderType, readAiSettings, writeAiSettings } from "../services/settingsService.js";

export const settingsRouter = Router();

settingsRouter.get("/", async (_req: Request, res: Response) => {
  try {
    const s = await readAiSettings();
    res.json(s);
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    res.status(500).json({ error: msg });
  }
});

settingsRouter.post("/", async (req: Request, res: Response) => {
  const body = req.body as Partial<AIProviderConfig>;
  if (!isValidProviderType(body.provider)) {
    res.status(400).json({ error: "Body must include a valid `provider` field." });
    return;
  }
  const current = await readAiSettings();
  const next: AIProviderConfig = {
    ...current,
    ...body,
    provider: body.provider,
  };
  try {
    await writeAiSettings(next);
    res.json(next);
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    res.status(400).json({ error: msg });
  }
});
