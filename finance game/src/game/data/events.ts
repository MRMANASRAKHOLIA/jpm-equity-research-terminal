import type { EffectOp, RandomEventDef, SceneId, SideQuestTemplate, Vec3 } from "@/game/types";

const rel = (npc: string, delta: Partial<Record<"friendship" | "trust" | "respect" | "rivalry" | "influence", number>>): EffectOp => ({
  type: "relationship",
  npc,
  delta,
});
const fx = (key: string, value: boolean | number | string = true): EffectOp => ({ type: "flag", key, value });

export const RANDOM_EVENTS: RandomEventDef[] = [
  {
    id: "manager_call",
    title: "Unexpected Manager Meeting",
    category: "Work",
    description:
      "Your phone buzzes. Vikram Malhotra: 'My office. Two minutes. Bring the Q3 pack.' He does not say please.",
    weight: 14,
    minDay: 2,
    choices: [
      {
        id: "go_now",
        text: "Drop everything and go.",
        effects: [rel("vikram", { trust: 4, respect: 2 }), { type: "energy", amount: -6 }, { type: "xp", amount: 25 }],
        result: "You arrived in ninety seconds. Vikram looked almost impressed. Almost.",
      },
      {
        id: "prepare",
        text: "Spend five minutes printing the key pages first.",
        effects: [rel("vikram", { respect: 5, trust: 2 }), { type: "energy", amount: -4 }, { type: "xp", amount: 35 }],
        result: "He grumbled about the wait, then spent twenty minutes praising your preparation to Riya.",
      },
      {
        id: "delegate",
        text: "Message him that you'll come after finishing the model.",
        effects: [rel("vikram", { trust: -4, rivalry: 3 }), { type: "xp", amount: 10 }],
        result: "The reply was a single full stop. You chose the model. Vikram chose to remember.",
      },
    ],
  },
  {
    id: "client_complaint",
    title: "Client Complaint",
    category: "Clients",
    description:
      "A client email lands in the shared inbox: 'There is a footnote in the Q3 pack that contradicts page four. Who signed this off?'",
    weight: 12,
    minDay: 3,
    choices: [
      {
        id: "own_it",
        text: "Call the client, own the error, send a corrected pack within the hour.",
        effects: [{ type: "reputation", amount: 5 }, { type: "xp", amount: 30 }, { type: "energy", amount: -6 }],
        result: "The client appreciated the honesty. They asked for you by name on the next mandate.",
      },
      {
        id: "forward",
        text: "Forward it to Priya. She'll know what to do.",
        effects: [rel("priya", { friendship: -2, trust: -1 }), { type: "reputation", amount: -1 }],
        result: "Priya fixed it in ten minutes and didn't say a word. Somehow that was worse.",
      },
      {
        id: "ignore",
        text: "It's a minor footnote. Leave it.",
        effects: [{ type: "reputation", amount: -4 }, rel("riya", { trust: -3 })],
        result: "By evening the client had copied Riya. The footnote was no longer minor.",
      },
    ],
  },
  {
    id: "office_rumour",
    title: "Office Rumour",
    category: "Politics",
    description:
      "Two interns are whispering by the water cooler: 'Apparently the whole strategy team is being moved to Bengaluru.'",
    weight: 12,
    minDay: 2,
    choices: [
      {
        id: "verify",
        text: "Ask Ananya if there's anything to it.",
        effects: [rel("ananya", { friendship: 4, trust: 3 }), { type: "xp", amount: 20 }],
        result: "Ananya rolled her eyes: 'Absolutely not. But I love that you asked me instead of believing it.'",
      },
      {
        id: "spread",
        text: "Share it with the floor. People should know.",
        effects: [rel("sneha", { rivalry: 5 }), { type: "reputation", amount: -3 }],
        result: "By lunch it had reached the executive floor. Sneha traced it back to you.",
      },
      {
        id: "ignore",
        text: "Not your circus. Back to work.",
        effects: [{ type: "xp", amount: 10 }],
        result: "You kept your head down. The rumour died by itself a day later.",
      },
    ],
  },
  {
    id: "investor_visit",
    title: "Investor Visit",
    category: "Networking",
    description:
      "Aditya Verma, the Northstar investor, is touring Floor 14 with Arjun. He stops near your desk and glances at your monitor.",
    weight: 9,
    minDay: 4,
    choices: [
      {
        id: "introduce",
        text: "Introduce yourself and explain what's on your screen.",
        effects: [rel("aditya", { trust: 5, respect: 3 }), rel("arjun", { respect: 3 }), { type: "xp", amount: 30 }],
        result: "Aditya asked two sharp questions and nodded. 'Keep an eye on this one,' he told Arjun.",
      },
      {
        id: "question",
        text: "Ask him what he looks for in a management team.",
        effects: [rel("aditya", { respect: 6, trust: 3 }), { type: "xp", amount: 35 }],
        result: "'People who tell me the downside before I ask,' he said. 'Most people only bring the upside.'",
      },
      {
        id: "stay",
        text: "Stay focused on your work.",
        effects: [{ type: "xp", amount: 10 }],
        result: "They moved on. The moment passed, but the model got finished.",
      },
    ],
  },
  {
    id: "layoff_rumour",
    title: "Restructuring Rumble",
    category: "Politics",
    description:
      "The support team is huddled in the pantry. Someone heard the words 'cost programme' in a lift.",
    weight: 8,
    minDay: 6,
    choices: [
      {
        id: "reassure",
        text: "Reassure a junior colleague and offer to help them prepare.",
        effects: [rel("ananya", { trust: 5, friendship: 3 }), { type: "xp", amount: 25 }, { type: "reputation", amount: 2 }],
        result: "Word got back to Ananya that you looked after someone with less power than you. She noticed.",
      },
      {
        id: "cv",
        text: "Quietly update your CV and call Neha.",
        effects: [rel("neha", { friendship: 5 }), { type: "xp", amount: 15 }],
        result: "Neha laughed: 'Always keep your CV warm.' You felt both cynical and employable.",
      },
      {
        id: "work",
        text: "Focus on your own deliverables.",
        effects: [{ type: "xp", amount: 20 }],
        result: "You got ahead on your work while the rumour mill churned.",
      },
    ],
  },
  {
    id: "celebration",
    title: "Cake in the Lounge",
    category: "Culture",
    description:
      "Rahul has organised a surprise birthday cake in the Floor 14 lounge. Half the department is there; the other half is pretending not to be.",
    weight: 10,
    minDay: 3,
    choices: [
      {
        id: "join",
        text: "Join the celebration.",
        effects: [
          rel("rahul", { friendship: 4 }),
          rel("ananya", { friendship: 3 }),
          { type: "energy", amount: 10 },
          { type: "xp", amount: 15 },
        ],
        result: "Ten minutes of cake and terrible singing. You felt like a person again.",
      },
      {
        id: "skip",
        text: "Send your wishes and stay at your desk.",
        effects: [{ type: "xp", amount: 15 }],
        result: "You got more done. The photos looked fun. That's the trade.",
      },
    ],
  },
  {
    id: "financial_emergency",
    title: "Payment Exception",
    category: "Finance",
    description:
      "A vendor payment has bounced and the treasury system is flagging a liquidity exception. Someone needs to call Riya before the bank does.",
    weight: 8,
    minDay: 5,
    choices: [
      {
        id: "alert",
        text: "Alert Riya immediately with the numbers.",
        effects: [rel("riya", { trust: 7, respect: 5 }), { type: "xp", amount: 40 }, { type: "energy", amount: -5 }],
        result: "Riya moved funds within minutes. 'This is exactly what I need from you,' she said. 'Fast, accurate, no drama.'",
      },
      {
        id: "fix",
        text: "Try to resolve it yourself before escalating.",
        effects: [{ type: "energy", amount: -10 }, { type: "xp", amount: 25 }, rel("riya", { trust: 2 })],
        result: "You fixed it — eventually. Riya would have preferred to know twenty minutes earlier.",
      },
      {
        id: "ignore",
        text: "Not your desk. Let finance ops handle it.",
        effects: [{ type: "reputation", amount: -2 }],
        result: "Finance ops handled it. They also mentioned to Riya that you'd seen the alert.",
      },
    ],
  },
  {
    id: "idea_credit",
    title: "Credit Where It's Due",
    category: "Politics",
    description:
      "In a department huddle, Kabir presents an idea you mentioned to him yesterday — as his own. Vikram nods approvingly.",
    weight: 9,
    minDay: 5,
    choices: [
      {
        id: "confront",
        text: "Politely note that you and Kabir discussed it yesterday.",
        effects: [rel("kabir", { rivalry: 8, respect: 3 }), rel("vikram", { respect: 3 }), { type: "xp", amount: 25 }],
        result: "Kabir flushed, then smiled. 'Great minds,' he said. Vikram wrote both your names down.",
      },
      {
        id: "document",
        text: "Say nothing now. Send the idea and your notes to Vikram afterwards.",
        effects: [rel("vikram", { trust: 5, respect: 4 }), { type: "xp", amount: 30 }],
        result: "Vikram replied: 'Received. I prefer ideas with timestamps.'",
      },
      {
        id: "let_go",
        text: "Let it go. It's one idea.",
        effects: [rel("kabir", { friendship: 3, trust: 2 }), { type: "xp", amount: 10 }],
        result: "Kabir found you later: 'I owe you one.' You weren't sure if that was true or useful.",
      },
    ],
  },
  {
    id: "market_scare",
    title: "Rates Shock",
    category: "Markets",
    description:
      "A headline flashes across the terminals: bond yields have jumped 40 basis points in an hour. The floor goes quiet.",
    weight: 9,
    minDay: 4,
    choices: [
      {
        id: "analyze",
        text: "Run a quick sensitivity check and send Riya a note.",
        effects: [rel("riya", { respect: 6, trust: 4 }), { type: "xp", amount: 35 }, { type: "energy", amount: -4 }],
        result: "Your note landed before the sell-side commentary. Riya forwarded it to the CFO with two words: 'Our desk.'",
      },
      {
        id: "watch",
        text: "Watch the market and take notes for later.",
        effects: [{ type: "xp", amount: 20 }],
        result: "You learned more in an hour of watching than in a week of slides.",
      },
      {
        id: "coffee",
        text: "Refill your coffee and wait for the storm to pass.",
        effects: [{ type: "energy", amount: 6 }],
        result: "The market calmed by three. Your coffee was excellent.",
      },
    ],
  },
  {
    id: "mixer_invite",
    title: "Fintech Mixer Invitation",
    category: "Networking",
    description:
      "A calendar invite appears: 'Fintech founders & finance leaders — rooftop mixer tonight.' It wasn't sent to the whole floor.",
    weight: 8,
    minDay: 5,
    choices: [
      {
        id: "accept",
        text: "Accept the invitation.",
        effects: [fx("mixer_invite_accepted", true), { type: "xp", amount: 25 }, { type: "energy", amount: -4 }],
        result: "You're on the list. The Conference Centre networking lounge is where it's happening.",
      },
      {
        id: "decline",
        text: "Decline — you have a model to finish.",
        effects: [{ type: "xp", amount: 15 }],
        result: "You stayed in. The model is beautiful. The guest list was better.",
      },
    ],
  },
];

export const SIDE_QUEST_TEMPLATES: SideQuestTemplate[] = [
  {
    id: "missing_footnote",
    title: "The Missing Footnote",
    npc: "priya",
    scene: "hq_office",
    brief: "Priya needs a printed model appendix for the committee file — and a second pair of eyes.",
    objectiveText: "Print the appendix and check it with Priya Nair",
    reward: { money: 4500, xp: 120, relationships: { priya: { trust: 4, friendship: 2 } } },
  },
  {
    id: "lunch_on_me",
    title: "Lunch Is On Me",
    npc: "rahul",
    scene: "cafe",
    brief: "Rahul wants to swap notes over lunch at Brew & Ledger. He's paying — allegedly.",
    objectiveText: "Meet Rahul Sethi for lunch at Brew & Ledger",
    reward: { money: 2500, xp: 100, relationships: { rahul: { friendship: 5, trust: 2 } } },
  },
  {
    id: "second_pair",
    title: "A Second Pair of Eyes",
    npc: "dev",
    scene: "hq_office",
    brief: "Dev's dashboard is showing an anomaly and he wants someone from finance to sense-check it.",
    objectiveText: "Review the anomaly at your workstation, then talk to Dev Patel",
    reward: { money: 5000, xp: 130, relationships: { dev: { trust: 4, friendship: 2 } } },
  },
  {
    id: "board_courier",
    title: "Board Pack Courier",
    npc: "sneha",
    scene: "hq_exec",
    brief: "Sneha needs the board agenda checked on the executive floor before the next session.",
    objectiveText: "Check the board agenda on the executive floor, then update Sneha Rao",
    reward: { money: 5000, xp: 130, reputation: 2, relationships: { sneha: { trust: 4 } } },
  },
  {
    id: "founder_coffee",
    title: "Founder Fuel",
    npc: "ishita",
    scene: "startup",
    brief: "Ishita wants a finance person's take on Lumen's runway — over free cold brew at Launchpad.",
    objectiveText: "Grab a coffee at Launchpad Hub and talk to Ishita Roy",
    reward: { money: 3500, xp: 130, relationships: { ishita: { friendship: 5, trust: 3 } } },
  },
  {
    id: "networking_nudge",
    title: "The Networking Nudge",
    npc: "neha",
    scene: "conference",
    brief: "Neha says there's an event at the Conference Centre and you're 'wasting your face' at your desk.",
    objectiveText: "Work the networking lounge at the Conference Centre",
    reward: { money: 3000, xp: 120, reputation: 3, relationships: { neha: { friendship: 4 } } },
  },
  {
    id: "mentor_reading",
    title: "The Mentor's Reading List",
    npc: "meera",
    scene: "school",
    brief: "Meera left a book recommendation at Ashford's library. Go and pick it up.",
    objectiveText: "Visit the Ashford library, then thank Meera Khanna",
    reward: { money: 2000, xp: 120, relationships: { meera: { respect: 4, trust: 2 } } },
  },
  {
    id: "quiet_word",
    title: "A Quiet Word",
    npc: "ananya",
    scene: "hq_lobby",
    brief: "Ananya has news that she'd rather share in person, away from the Floor 14 gossip.",
    objectiveText: "Meet Ananya Desai in the lobby",
    reward: { money: 2000, xp: 110, relationships: { ananya: { friendship: 5, trust: 3 } } },
  },
  {
    id: "treasury_recon",
    title: "Treasury Recon",
    npc: "riya",
    scene: "bank",
    brief: "Riya wants the Northbridge advisor's read on deposit rates before the treasury review.",
    objectiveText: "Visit the Northbridge Bank advisor, then report back to Riya Kapoor",
    reward: { money: 6000, xp: 140, reputation: 2, relationships: { riya: { trust: 4 } } },
  },
  {
    id: "deal_fuel",
    title: "Deal Fuel",
    npc: "arjun",
    scene: "hq_exec",
    brief: "The executive floor espresso bar is out of beans and Arjun is not coping well.",
    objectiveText: "Sort out coffee on the executive floor and check in with Arjun Mehta",
    reward: { money: 6000, xp: 150, reputation: 2, relationships: { arjun: { respect: 4 } } },
    minDay: 10,
  },
];

/** Scene -> spawn used when fast-travelling to a location from the map */
export const SCENE_TRAVEL: Partial<Record<SceneId, { spawn: string; cost: number; minutes: number }>> = {
  city: { spawn: "plaza", cost: 0, minutes: 10 },
  hq_lobby: { spawn: "entry", cost: 40, minutes: 12 },
  hq_office: { spawn: "lounge", cost: 0, minutes: 5 },
  hq_exec: { spawn: "elevator", cost: 0, minutes: 4 },
  apartment: { spawn: "door", cost: 0, minutes: 10 },
  cafe: { spawn: "entry", cost: 0, minutes: 10 },
  bank: { spawn: "entry", cost: 0, minutes: 12 },
  startup: { spawn: "entry", cost: 0, minutes: 12 },
  school: { spawn: "entry", cost: 0, minutes: 14 },
  conference: { spawn: "entry", cost: 0, minutes: 12 },
  mall: { spawn: "entry", cost: 0, minutes: 12 },
  restaurant: { spawn: "entry", cost: 0, minutes: 12 },
};

export const LOCATION_MARKERS: Partial<Record<SceneId, Vec3>> = {};
