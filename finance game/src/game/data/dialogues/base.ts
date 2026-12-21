import type { DialogueChoice, DialogueTree, EffectOp } from "@/game/types";
import { CHARACTER_MAP } from "@/game/data/characters";

export function makeBaseTree(
  id: string,
  chat: string[],
  work: string[],
  personal: string[],
  unlock: { minFriendship?: number; minTrust?: number; minRespect?: number } = { minFriendship: 35 }
): DialogueTree {
  const c = CHARACTER_MAP[id];
  const personalEffects: EffectOp[] = [
    { type: "relationship", npc: id, delta: { friendship: 6, trust: 5, respect: 2 } },
    { type: "flag", key: `personal_${id}`, value: true },
    { type: "xp", amount: 30 },
    { type: "memory", npc: id, summary: "Shared something personal with you.", sentiment: "positive", weight: 2 },
  ];

  const leave: DialogueChoice = { id: "leave", text: "I should get back to work.", tone: "neutral" };
  const choices: DialogueChoice[] = [
    {
      id: "chat",
      text: "Catch up",
      tone: "warm",
      next: "chat",
      effects: [
        { type: "relationship", npc: id, delta: { friendship: 2, trust: 1 } },
        { type: "memory", npc: id, summary: "Had a quick catch-up with you.", sentiment: "positive", weight: 1 },
      ],
    },
    { id: "work", text: "Ask about the work", tone: "professional", next: "work" },
    {
      id: "personal",
      text: "Ask something personal",
      tone: "empathetic",
      next: "personal",
      requires: unlock,
      hint: "Requires a closer relationship",
    },
    { id: "advice", text: "Ask for finance advice", tone: "professional", next: "advice" },
    leave,
  ];

  return {
    id,
    npc: id,
    entry: "greet",
    nodes: {
      greet: {
        id: "greet",
        speaker: id,
        text: [c.greeting],
        choices,
      },
      chat: {
        id: "chat",
        speaker: id,
        text: chat,
        choices: [
          { id: "chat_work", text: "What are you working on?", next: "work", tone: "professional" },
          {
            id: "chat_personal",
            text: "Tell me something I don't know about you.",
            next: "personal",
            requires: unlock,
            tone: "warm",
          },
          { id: "chat_end", text: "Good talking to you.", tone: "warm" },
        ],
      },
      work: {
        id: "work",
        speaker: id,
        text: work,
        choices: [
          { id: "work_advice", text: "What should I be learning?", next: "advice", tone: "professional" },
          { id: "work_chat", text: "Catch up", next: "chat", tone: "warm" },
          { id: "work_end", text: "Thanks — I'll get on it.", tone: "professional" },
        ],
      },
      personal: {
        id: "personal",
        speaker: id,
        text: personal,
        effects: personalEffects,
        choices: [
          { id: "personal_advice", text: "That's worth remembering.", next: "advice", tone: "empathetic" },
          { id: "personal_end", text: "Thank you for telling me.", tone: "empathetic" },
        ],
      },
      advice: {
        id: "advice",
        speaker: id,
        text: [c.financeTip, "Now apply it to the next number you touch."],
        choices: [
          { id: "advice_chat", text: "Catch up", next: "chat", tone: "warm" },
          { id: "advice_end", text: "Noted.", tone: "professional" },
        ],
      },
    },
  };
}

export const relFx = (
  npc: string,
  delta: Partial<Record<"friendship" | "trust" | "respect" | "rivalry" | "influence", number>>
): EffectOp => ({ type: "relationship", npc, delta });

export const memFx = (
  npc: string,
  summary: string,
  sentiment: "positive" | "negative" | "neutral",
  weight = 1
): EffectOp => ({ type: "memory", npc, summary, sentiment, weight });

export const decisionFx = (key: string, value: string): EffectOp => ({
  type: "decision",
  key,
  value,
});

export const flagFx = (key: string, value: boolean | number | string = true): EffectOp => ({
  type: "flag",
  key,
  value,
});

export const xpFx = (amount: number): EffectOp => ({ type: "xp", amount });
