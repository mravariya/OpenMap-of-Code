import gettingStarted from "./content/getting-started.md?raw";
import playbook from "@openmap-root/CURSOR_AI_PLAYBOOK.md?raw";

export type DocPage = { id: string; title: string; content: string };

export const DOC_PAGES: DocPage[] = [
  { id: "start", title: "Getting started", content: gettingStarted },
  { id: "playbook", title: "Cursor AI playbook", content: playbook },
];
