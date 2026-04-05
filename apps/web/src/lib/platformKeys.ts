/** True when the platform typically uses ⌘ as the primary modifier (macOS / iOS). */
export function isApplePlatform(): boolean {
  if (typeof navigator === "undefined") {
    return false;
  }
  return /Mac|iPhone|iPod|iPad/i.test(navigator.platform) || navigator.userAgent.includes("Mac");
}

export function modSymbol(): string {
  return isApplePlatform() ? "⌘" : "Ctrl";
}

export function shiftSymbol(): string {
  return isApplePlatform() ? "⇧" : "Shift";
}
