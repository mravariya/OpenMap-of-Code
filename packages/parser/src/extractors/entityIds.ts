import { createHash } from "node:crypto";

export function entityId(parts: string[]): string {
  return createHash("sha256").update(parts.join("|"), "utf8").digest("hex").slice(0, 40);
}
