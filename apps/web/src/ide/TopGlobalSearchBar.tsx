import type { ProjectAnalysis } from "@openmap/shared";
import { useProjectStore } from "../store/useProjectStore.js";
import { GlobalCodeSearchField } from "./GlobalCodeSearchField.js";

type Props = {
  analysis: ProjectAnalysis | null;
};

export function TopGlobalSearchBar({ analysis }: Props) {
  const globalSearchFocusNonce = useProjectStore((s) => s.globalSearchFocusNonce);

  return <GlobalCodeSearchField analysis={analysis} variant="header" focusNonce={globalSearchFocusNonce} />;
}
