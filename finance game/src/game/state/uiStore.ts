import { create } from "zustand";
import type { NotificationItem, PanelId } from "@/game/types";
import { audio } from "@/game/systems/audio";

export const HUB_NODE = "__hub__";

export interface DialogueSession {
  npcId: string;
  nodeId: string;
  missionId?: string;
  objectiveId?: string;
}

export interface PromptState {
  text: string;
  key: string;
  icon?: string;
}

export type Screen = "menu" | "creator" | "game";

interface UIState {
  screen: Screen;
  setScreen: (s: Screen) => void;

  panel: PanelId;
  panelPayload: string | null;
  panelHistory: { panel: PanelId; payload: string | null }[];
  openPanel: (panel: PanelId, payload?: string) => void;
  closePanel: () => void;
  backPanel: () => void;

  dialogue: DialogueSession | null;
  openDialogue: (session: DialogueSession) => void;
  setDialogueNode: (nodeId: string) => void;
  clearDialogue: () => void;

  cinematic: string | null;
  cinematicStartedAt: number;
  startCinematic: (id: string) => void;
  clearCinematic: () => void;

  financeTask: string | null;
  financeSource: "computer" | "whiteboard" | "boardroom" | "phone" | null;
  openFinance: (taskId: string, source?: UIState["financeSource"]) => void;
  closeFinance: () => void;

  notifications: NotificationItem[];
  pushNotification: (title: string, body?: string, tone?: NotificationItem["tone"], icon?: string) => void;
  dismissNotification: (id: string) => void;

  prompt: PromptState | null;
  setPrompt: (p: PromptState | null) => void;

  playerPos: [number, number];
  setPlayerPos: (x: number, z: number) => void;

  missionBriefQueue: string[];
  queueMissionBrief: (id: string) => void;
  shiftMissionBrief: () => void;

  completionQueue: string[];
  queueMissionComplete: (id: string) => void;
  shiftMissionComplete: () => void;

  eventId: string | null;
  openEvent: (id: string) => void;
  closeEvent: () => void;

  levelUp: { level: number; rank: string } | null;
  clearLevelUp: () => void;

  ending: string | null;
  setEnding: (ending: string | null) => void;

  boardResult: { approved: boolean; forVotes: number; againstVotes: number; ending: string; note: string } | null;
  setBoardResult: (r: UIState["boardResult"]) => void;

  fade: number;
  setFade: (v: number) => void;

  hudVisible: boolean;
  setHudVisible: (v: boolean) => void;

  showControlsHint: boolean;
  setShowControlsHint: (v: boolean) => void;

  /** Dialogue close callback token so closing through ESC still finishes missions */
  closeDialogueWithEffect: () => void;
  registerDialogueCloser: (fn: () => void) => void;
  dialogueCloser: (() => void) | null;
}

let notifCounter = 0;

export const useUI = create<UIState>((set, get) => ({
  screen: "menu",
  setScreen: (s) => set({ screen: s }),

  panel: "none",
  panelPayload: null,
  panelHistory: [],
  openPanel: (panel, payload: string | null = null) => {
    const cur = get().panel;
    audio.open();
    set((st) => ({
      panel,
      panelPayload: payload,
      panelHistory:
        cur !== "none" && cur !== panel
          ? [...st.panelHistory.slice(-6), { panel: cur, payload: st.panelPayload }]
          : st.panelHistory,
    }));
  },
  closePanel: () => {
    audio.close();
    set({ panel: "none", panelPayload: null, panelHistory: [] });
  },
  backPanel: () => {
    const hist = get().panelHistory;
    if (!hist.length) {
      set({ panel: "none", panelPayload: null });
      return;
    }
    const prev = hist[hist.length - 1];
    set({ panel: prev.panel, panelPayload: prev.payload, panelHistory: hist.slice(0, -1) });
  },

  dialogue: null,
  openDialogue: (session) => set({ dialogue: session, prompt: null }),
  setDialogueNode: (nodeId) => {
    const d = get().dialogue;
    if (d) set({ dialogue: { ...d, nodeId } });
  },
  clearDialogue: () => set({ dialogue: null }),

  cinematic: null,
  cinematicStartedAt: 0,
  startCinematic: (id) => set({ cinematic: id, cinematicStartedAt: Date.now(), panel: "none", prompt: null }),
  clearCinematic: () => set({ cinematic: null }),

  financeTask: null,
  financeSource: null,
  openFinance: (taskId, source = "computer") => set({ financeTask: taskId, financeSource: source, panel: "none", prompt: null }),
  closeFinance: () => set({ financeTask: null, financeSource: null }),

  notifications: [],
  pushNotification: (title, body, tone = "info", icon) => {
    const id = `n_${Date.now()}_${notifCounter++}`;
    const item: NotificationItem = { id, title, body, tone, createdAt: Date.now(), icon };
    set((st) => ({ notifications: [...st.notifications.slice(-4), item] }));
    audio.notification();
    window.setTimeout(() => {
      set((st) => ({ notifications: st.notifications.filter((n) => n.id !== id) }));
    }, 6500);
  },
  dismissNotification: (id) => set((st) => ({ notifications: st.notifications.filter((n) => n.id !== id) })),

  prompt: null,
  setPrompt: (p) => {
    const cur = get().prompt;
    if (cur?.text === p?.text) return;
    set({ prompt: p });
  },

  playerPos: [0, 0],
  setPlayerPos: (x, z) => set({ playerPos: [x, z] }),

  missionBriefQueue: [],
  queueMissionBrief: (id) => {
    if (get().missionBriefQueue.includes(id)) return;
    set((st) => ({ missionBriefQueue: [...st.missionBriefQueue, id] }));
  },
  shiftMissionBrief: () => set((st) => ({ missionBriefQueue: st.missionBriefQueue.slice(1) })),

  completionQueue: [],
  queueMissionComplete: (id) => set((st) => ({ completionQueue: [...st.completionQueue, id] })),
  shiftMissionComplete: () => set((st) => ({ completionQueue: st.completionQueue.slice(1) })),

  eventId: null,
  openEvent: (id) => set({ eventId: id, prompt: null }),
  closeEvent: () => set({ eventId: null }),

  levelUp: null,
  clearLevelUp: () => set({ levelUp: null }),

  ending: null,
  setEnding: (ending) => set({ ending }),

  boardResult: null,
  setBoardResult: (r) => set({ boardResult: r }),

  fade: 0,
  setFade: (v) => set({ fade: v }),

  hudVisible: true,
  setHudVisible: (v) => set({ hudVisible: v }),

  showControlsHint: true,
  setShowControlsHint: (v) => set({ showControlsHint: v }),

  dialogueCloser: null,
  registerDialogueCloser: (fn) => set({ dialogueCloser: fn }),
  closeDialogueWithEffect: () => {
    const fn = get().dialogueCloser;
    if (fn) fn();
    else set({ dialogue: null });
  },
}));
