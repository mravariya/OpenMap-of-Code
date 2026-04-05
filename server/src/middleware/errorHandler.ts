import type { NextFunction, Request, Response } from "express";
import type { MulterError } from "multer";

export function errorHandler(
  err: Error,
  _req: Request,
  res: Response,
  _next: NextFunction,
): void {
  console.error(err);

  const multerErr = err as MulterError;
  if (multerErr.code === "LIMIT_FILE_SIZE") {
    res.status(413).json({ success: false, error: "File exceeds 500MB limit." });
    return;
  }

  const withStatus = err as Error & { statusCode?: number; retryAfter?: number };
  if (withStatus.statusCode === 429) {
    if (withStatus.retryAfter !== undefined) {
      res.setHeader("Retry-After", String(withStatus.retryAfter));
    }
    res.status(429).json({ success: false, error: err.message });
    return;
  }

  res.status(500).json({ success: false, error: err.message || "Internal server error" });
}
