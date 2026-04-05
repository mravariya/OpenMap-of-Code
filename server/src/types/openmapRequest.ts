import type { Request } from "express";

/** Express request carrying an OpenMap project id (upload flow). */
export type OpenmapRequest = Request & { openmapProjectId?: string };
