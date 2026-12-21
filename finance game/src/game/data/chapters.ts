import type { ChapterDef } from "@/game/types";

export const CHAPTERS: ChapterDef[] = [
  {
    number: 1,
    title: "The First Day",
    subtitle: "Meridian District · Monday",
    summary:
      "Your first day at Meridian Capital. Survive the lobby, find your desk on Floor 14, complete your first financial analysis, and face the 6 o'clock review.",
    openingCinematic: "ch1_open",
    mainMissions: ["first_day", "desk_life", "numbers_dont_lie", "six_pm_review"],
    rewards: { money: 8000, xp: 120, reputation: 2 },
    unlockText: "Chapter 2 — Surviving the Office. The floor is now open for you to explore.",
  },
  {
    number: 2,
    title: "Surviving the Office",
    subtitle: "Floor 14 · Corporate Finance",
    summary:
      "The numbers made sense; the people are harder. Navigate Kabir's alliance-building, investigate a rumour that could cost people their jobs, and have lunch with the CFO.",
    openingCinematic: "ch2_open",
    mainMissions: ["office_politics", "rumor_mill", "cfo_lunch"],
    rewards: { money: 12000, xp: 180, reputation: 4, skillPoints: 1 },
    unlockText: "Chapter 3 — The First Financial Assignment. Meera Khanna has noticed you.",
  },
  {
    number: 3,
    title: "The First Financial Assignment",
    subtitle: "Lumen Systems · Valuation",
    summary:
      "Build a five-year DCF for Lumen Systems and defend it in Meera's mock boardroom. For the first time, your name is attached to a real number.",
    openingCinematic: "ch3_open",
    mainMissions: ["first_assignment", "boardroom_rehearsal"],
    rewards: { money: 18000, xp: 220, reputation: 5, skillPoints: 1 },
    unlockText: "Chapter 4 — Office Politics. Someone is leaking Atlas files.",
  },
  {
    number: 4,
    title: "Office Politics",
    subtitle: "The Rival's Gambit",
    summary:
      "Someone copied the Atlas files from Karan Bhatia's desk. Gather the evidence, choose what to do with it, and build an alliance with the CFO over dinner at Osteria Nove.",
    openingCinematic: "ch4_open",
    mainMissions: ["rivals_gambit", "cfo_alliance"],
    rewards: { money: 20000, xp: 260, reputation: 6 },
    unlockText: "Chapter 5 — The Corporate Crisis. The market has other plans.",
  },
  {
    number: 5,
    title: "The Corporate Crisis",
    subtitle: "Market Open · Red Screens",
    summary:
      "Markets have repriced risk overnight. Recalculate Meridian's WACC, advise Arjun Mehta on the truth, and decide how the firm tells its story to the street.",
    openingCinematic: "ch5_open",
    mainMissions: ["crisis_at_meridian", "the_story_we_tell"],
    rewards: { money: 30000, xp: 320, reputation: 8, skillPoints: 1 },
    unlockText: "Chapter 6 — The Major Acquisition. The board wants Lumen Systems.",
  },
  {
    number: 6,
    title: "The Major Acquisition",
    subtitle: "Project Atlas",
    summary:
      "Negotiate with Lumen's founder Ishita Roy, win over Northstar's Aditya Verma, verify the diligence at Northbridge Bank, and write the board memo for the deal of the year.",
    openingCinematic: "ch6_open",
    mainMissions: ["project_atlas", "due_diligence", "board_memo"],
    rewards: { money: 40000, xp: 420, reputation: 10, skillPoints: 1 },
    unlockText: "Chapter 7 — The Promotion Battle. Vikram is retiring, and there is one seat.",
  },
  {
    number: 7,
    title: "The Promotion Battle",
    subtitle: "One Seat · Two Candidates",
    summary:
      "Vikram is retiring. You and Kabir are competing for the manager's chair. Settle the ground rules, present Project Atlas to the board, and hear Arjun's verdict.",
    openingCinematic: "ch7_open",
    mainMissions: ["promotion_battle", "board_presentation"],
    rewards: { money: 50000, xp: 520, reputation: 12, skillPoints: 1 },
    unlockText: "Chapter 8 — The Executive Floor. The board will see you now.",
  },
  {
    number: 8,
    title: "The Executive Floor",
    subtitle: "Floor 32 · The Vote",
    summary:
      "The board convenes on Floor 32. Answer Sanjay's question, present your case, and call the vote on Project Atlas. Your ending depends on every decision you've made.",
    openingCinematic: "ch8_open",
    mainMissions: ["executive_floor", "legacy"],
    rewards: { money: 100000, xp: 800, reputation: 20 },
    unlockText: "You have reached the executive floor. Meridian Capital is yours to shape.",
  },
];

export const CHAPTER_MAP: Record<number, ChapterDef> = Object.fromEntries(CHAPTERS.map((c) => [c.number, c]));

export function getChapter(n: number): ChapterDef | undefined {
  return CHAPTER_MAP[n];
}
