import type { FileInfo, ProjectAnalysis } from "@openmap/shared";
import { useMemo, useState } from "react";
import { useProjectStore } from "../store/useProjectStore.js";
import { ExplorerEntryIcon } from "./ExplorerFileIcons.js";

type TreeNode = {
  name: string;
  fullPath: string;
  file?: FileInfo;
  children: Map<string, TreeNode>;
};

function buildTree(files: Record<string, FileInfo>): TreeNode {
  const root: TreeNode = { name: "", fullPath: "", children: new Map() };
  for (const f of Object.values(files)) {
    const parts = f.path.split(/[/\\]/).filter(Boolean);
    let cur = root;
    let acc = "";
    for (let i = 0; i < parts.length; i++) {
      const seg = parts[i]!;
      acc = acc ? `${acc}/${seg}` : seg;
      if (!cur.children.has(seg)) {
        cur.children.set(seg, {
          name: seg,
          fullPath: acc,
          file: i === parts.length - 1 ? f : undefined,
          children: new Map(),
        });
      }
      cur = cur.children.get(seg)!;
    }
  }
  return root;
}

function sortEntries(map: Map<string, TreeNode>): [string, TreeNode][] {
  return [...map.entries()].sort(([a, na], [b, nb]) => {
    const da = na.children.size > 0 && !na.file;
    const db = nb.children.size > 0 && !nb.file;
    if (da !== db) {
      return da ? -1 : 1;
    }
    return a.localeCompare(b);
  });
}

function Row({
  node,
  depth,
  onOpen,
}: {
  node: TreeNode;
  depth: number;
  onOpen: (path: string, fileId: string) => void;
}) {
  const selectedEntity = useProjectStore((s) => s.selectedEntity);
  const [open, setOpen] = useState(depth < 2);
  const entries = sortEntries(node.children);
  const isFolder = entries.length > 0;
  const isFileSelected =
    !!node.file &&
    selectedEntity?.kind === "file" &&
    selectedEntity.id === node.file.id;

  if (node.name === "" && depth === 0) {
    return (
      <ul className="space-y-0.5">
        {entries.map(([k, child]) => (
          <Row key={k} node={child} depth={0} onOpen={onOpen} />
        ))}
      </ul>
    );
  }

  return (
    <li className="select-none text-[11px]">
      <div
        className={
          isFileSelected
            ? "flex cursor-pointer items-center gap-1 rounded bg-vsc-list-active px-1 py-0.5"
            : "flex cursor-pointer items-center gap-1 rounded px-1 py-0.5 hover:bg-vsc-listHover"
        }
        style={{ paddingLeft: 4 + depth * 10 }}
        onClick={() => {
          if (isFolder) {
            setOpen((o) => !o);
          } else if (node.file) {
            onOpen(node.fullPath, node.file.id);
          }
        }}
      >
        <span className="w-3 shrink-0 text-center text-[10px] leading-none text-vsc-muted" aria-hidden>
          {isFolder ? (open ? "▾" : "▸") : "\u00a0"}
        </span>
        <ExplorerEntryIcon name={node.name} isFolder={isFolder} expanded={open} />
        <span className={node.file ? "min-w-0 truncate font-mono text-[11px] text-vsc-accent" : "text-vsc-muted"}>
          {node.name}
        </span>
      </div>
      {isFolder && open ? (
        <ul className="mt-0.5">
          {entries.map(([k, child]) => (
            <Row key={k} node={child} depth={depth + 1} onOpen={onOpen} />
          ))}
        </ul>
      ) : null}
    </li>
  );
}

type Props = {
  analysis: ProjectAnalysis;
};

export function FileExplorer({ analysis }: Props) {
  const openCodeViewer = useProjectStore((s) => s.openCodeViewer);
  const selectEntity = useProjectStore((s) => s.selectEntity);

  const tree = useMemo(() => buildTree(analysis.files), [analysis.files]);

  return (
    <div className="h-full overflow-y-auto p-2">
      <Row
        node={tree}
        depth={0}
        onOpen={(path, fileId) => {
          selectEntity({ kind: "file", id: fileId });
          openCodeViewer(path);
        }}
      />
    </div>
  );
}
