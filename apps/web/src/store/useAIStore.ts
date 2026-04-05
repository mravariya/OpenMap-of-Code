import { create } from "zustand";

interface AIState {
  focusedEntityId: string | null;
  setFocusedEntityId: (id: string | null) => void;
}

export const useAIStore = create<AIState>((set) => ({
  focusedEntityId: null,
  setFocusedEntityId: (focusedEntityId) => set({ focusedEntityId }),
}));
