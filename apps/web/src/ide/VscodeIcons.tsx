/** Simple 16×16 SVGs in a VS Code–style monochrome accent; not official Codicons. */

type IconProps = { className?: string };

export function IconExplorer({ className }: IconProps) {
  return (
    <svg className={className} width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden>
      <path
        fill="currentColor"
        d="M2 3.5A1.5 1.5 0 013.5 2h2.879a1.5 1.5 0 011.06.44l.72.72H12.5A1.5 1.5 0 0114 4.72v7.78a1.5 1.5 0 01-1.5 1.5h-9A1.5 1.5 0 012 12.5v-9z"
        opacity="0.85"
      />
    </svg>
  );
}

/** Search / magnifying glass (outline, VS Code–style). */
export function IconSearch({ className }: IconProps) {
  return (
    <svg className={className} width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden>
      <circle cx="6.75" cy="6.75" r="4.25" stroke="currentColor" strokeWidth="1.35" fill="none" />
      <path
        stroke="currentColor"
        strokeWidth="1.35"
        strokeLinecap="round"
        d="M10.2 10.2L13.5 13.5"
      />
    </svg>
  );
}

export function IconGraph({ className }: IconProps) {
  return (
    <svg className={className} width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden>
      <circle cx="4" cy="4" r="2" fill="currentColor" />
      <circle cx="12" cy="5" r="2" fill="currentColor" />
      <circle cx="7" cy="12" r="2" fill="currentColor" />
      <path stroke="currentColor" strokeWidth="1.2" d="M5.2 5.2l2.1 5.1M10 6.3L8.3 10.2M5.7 4.3l4.8.5" />
    </svg>
  );
}

export function IconPlayRun({ className }: IconProps) {
  return (
    <svg className={className} width="16" height="16" viewBox="0 0 16 16" fill="currentColor" aria-hidden>
      <path d="M4 3.5v9l8-4.5-8-4.5z" />
    </svg>
  );
}

export function IconDatabase({ className }: IconProps) {
  return (
    <svg className={className} width="16" height="16" viewBox="0 0 16 16" fill="currentColor" aria-hidden>
      <ellipse cx="8" cy="4" rx="5" ry="2" opacity="0.9" />
      <path d="M3 4v2.5c0 1.1 2.2 2 5 2s5-.9 5-2V4" fill="none" stroke="currentColor" strokeWidth="1.2" />
      <path d="M3 8.5V11c0 1.1 2.2 2 5 2s5-.9 5-2V8.5" fill="none" stroke="currentColor" strokeWidth="1.2" />
    </svg>
  );
}

export function IconBook({ className }: IconProps) {
  return (
    <svg className={className} width="16" height="16" viewBox="0 0 16 16" fill="currentColor" aria-hidden>
      <path d="M3 3h5a2 2 0 012 2v8H5a2 2 0 00-2-2V3zm7 0h3v9a2 2 0 01-2 2H10V3z" opacity="0.9" />
    </svg>
  );
}

export function IconCode({ className }: IconProps) {
  return (
    <svg className={className} width="16" height="16" viewBox="0 0 16 16" fill="currentColor" aria-hidden>
      <path d="M5 4L2 8l3 4h2L4 8l3-4H5zm6 0h2l3 4-3 4h-2l3-4-3-4z" />
    </svg>
  );
}

export function IconSymbolFunction({ className }: IconProps) {
  return (
    <svg className={className} width="16" height="16" viewBox="0 0 16 16" fill="currentColor" aria-hidden>
      <path d="M4 13V8.5C4 6.5 5.2 5 7 5c.8 0 1.5.2 2 .6V3h2v10h-2V8.5c0-1-.6-1.6-1.5-1.6S6 7.4 6 8.5V13H4z" />
    </svg>
  );
}

export function IconSymbolVariable({ className }: IconProps) {
  return (
    <svg className={className} width="16" height="16" viewBox="0 0 16 16" fill="currentColor" aria-hidden>
      <path d="M3 3h10v2H9v8H7V5H3V3z" />
    </svg>
  );
}

export function IconSymbolClass({ className }: IconProps) {
  return (
    <svg className={className} width="16" height="16" viewBox="0 0 16 16" fill="currentColor" aria-hidden>
      <path d="M8 2l5 3v6l-5 3-5-3V5l5-3zm0 2.2L5 5.5v5l3 1.8 3-1.8v-5L8 4.2z" />
    </svg>
  );
}

export function IconSettingsGear({ className }: IconProps) {
  return (
    <svg className={className} width="16" height="16" viewBox="0 0 16 16" fill="currentColor" aria-hidden>
      <path d="M8 10.5a2.5 2.5 0 100-5 2.5 2.5 0 000 5zm5.1-1.7l-1-.6.1-1.1 1-.6-.3-1.7-1.1.1-.8-.8.1-1.1-1.7-.3-.6 1-1.1.1-.6-1-1.7-.3-.3 1.7-.6 1-1.1-.1-.8.8-1.1-.1-.3 1.7 1 .6-.1 1.1 1 .6.3 1.7-1.1-.1.8.8-.1 1.1 1.7.3.6-1 1.1.1.6 1 1.7.3z" />
    </svg>
  );
}

export function IconTerminal({ className }: IconProps) {
  return (
    <svg className={className} width="16" height="16" viewBox="0 0 16 16" fill="currentColor" aria-hidden>
      <path d="M2 3h12v10H2V3zm1.5 1.5v7h9v-7h-9zm1.5 1.5L7 8 5 10l1 1 3-3-3-3-1 1zm4.5 5h2v-1h-2v1z" />
    </svg>
  );
}

export function IconCloudDownload({ className }: IconProps) {
  return (
    <svg className={className} width="16" height="16" viewBox="0 0 16 16" fill="currentColor" aria-hidden>
      <path d="M11 11l-3 3-3-3h2V7h2v4h2zm1-6.5a3.5 3.5 0 00-6.7-1A3 3 0 002 6.5 2.5 2.5 0 002.5 11H4v-1h-.5C2.7 10 2 9.3 2 8.5a1.5 1.5 0 011.5-1.5h.3l.2-.9A2.5 2.5 0 018 4.1a3.5 3.5 0 014 3.4z" />
    </svg>
  );
}

export function IconChart({ className }: IconProps) {
  return (
    <svg className={className} width="16" height="16" viewBox="0 0 16 16" fill="currentColor" aria-hidden>
      <path d="M2 13h12v1H2v-1zm2-4h2v3H4V9zm3-3h2v6H7V6zm3-4h2v10h-2V2z" />
    </svg>
  );
}

export function IconLightbulb({ className }: IconProps) {
  return (
    <svg className={className} width="16" height="16" viewBox="0 0 16 16" fill="currentColor" aria-hidden>
      <path d="M8 2a4 4 0 00-2 7.5V12h4V9.5A4 4 0 008 2zm-1 11h2v1H7v-1zm0 2h2v1H7v-1z" />
    </svg>
  );
}

/** AI / sparkle (title bar). */
export function IconSparkles({ className }: IconProps) {
  return (
    <svg className={className} width="16" height="16" viewBox="0 0 16 16" fill="currentColor" aria-hidden>
      <path d="M8 1l.6 3.2L12 5l-3.4.8L8 9l-.6-3.2L4 5l3.4-.8L8 1zM4 10l.35 1.7 1.65.4-1.65.35L4 14l-.35-1.55L2 12l1.65-.35L4 10zm7 1l.3 1.4 1.4.35-1.4.3L11 15l-.3-1.35L9.5 13l1.2-.25L11 11z" />
    </svg>
  );
}

/** Documentation (GitBook-style pages). */
export function IconDocs({ className }: IconProps) {
  return (
    <svg className={className} width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden>
      <path
        stroke="currentColor"
        strokeWidth="1.2"
        strokeLinejoin="round"
        d="M3 2.5h5.2L11.5 6v8.5a.5.5 0 01-.5.5H3a1 1 0 01-1-1v-10a1 1 0 011-1z"
      />
      <path stroke="currentColor" strokeWidth="1" d="M8.5 2.5V6h3" />
      <path stroke="currentColor" strokeWidth="0.9" strokeLinecap="round" d="M4.5 9h4M4.5 11h5" />
    </svg>
  );
}

/**
 * VS Code–style Extensions icon: three rounded outline squares (L) + one rotated square offset top-right.
 * Outline + currentColor only (no fill) so it reads correctly in light and dark activity bars.
 */
/** Source control / Git (simplified diamond + branch). */
export function IconGit({ className }: IconProps) {
  return (
    <svg className={className} width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden>
      <circle cx="4" cy="12" r="1.6" fill="currentColor" />
      <circle cx="4" cy="4" r="1.6" fill="currentColor" />
      <circle cx="12" cy="8" r="1.6" fill="currentColor" />
      <path
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
        d="M4 5.6V10.4M4 5.6c0 1.8 1.4 2.4 4 2.4h2.2"
      />
    </svg>
  );
}

export function IconExtensions({ className }: IconProps) {
  const sw = 1.5;
  const s = {
    fill: "none",
    stroke: "currentColor",
    strokeWidth: sw,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
  };
  return (
    <svg
      className={className}
      width="16"
      height="16"
      viewBox="0 0 16 16"
      fill="none"
      overflow="visible"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden
      data-extensions-icon="outline-l-diamond"
    >
      <rect x="1.85" y="2" width="4.1" height="4.1" rx="0.82" {...s} />
      <rect x="1.85" y="7.2" width="4.1" height="4.1" rx="0.82" {...s} />
      <rect x="7.05" y="7.2" width="4.1" height="4.1" rx="0.82" {...s} />
      {/* Diamond: aligned with top row, nudged up/right like VS Code */}
      <g transform="translate(11.15, 3.85) rotate(45)">
        <rect x="-1.65" y="-1.65" width="3.3" height="3.3" rx="0.66" {...s} />
      </g>
    </svg>
  );
}
