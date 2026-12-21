import type { DialogueTree } from "@/game/types";
import { decisionFx, flagFx, makeBaseTree, memFx, relFx, xpFx } from "./base";

// ---------------------------------------------------------------------------
// ADITYA VERMA — External investor
// ---------------------------------------------------------------------------
const adityaBase = makeBaseTree(
  "aditya",
  [
    "I own eight percent of Meridian. That makes me a shareholder, which is a polite word for someone who never stops asking questions.",
    "You're more prepared than the last three analysts Northstar interviewed. That's not a job offer. Yet.",
  ],
  [
    "I'm stress-testing the Atlas business case: downside revenue, churn, integration cost. The base case is always beautiful. I don't pay for beautiful.",
    "Tell me your downside case and I'll tell you whether I believe your upside.",
  ],
  [
    "I grew up in a two-room flat above a chemist's shop. The first time I saw a valuation model I thought it was a magic trick. Then I learned where the assumptions were hidden.",
    "Money doesn't change people. It reveals the price at which they'll change themselves. I'm still learning mine.",
  ],
  { minTrust: 42 }
);

export const ADITYA_TREE: DialogueTree = {
  ...adityaBase,
  nodes: {
    ...adityaBase.nodes,
    investor_ch6: {
      id: "investor_ch6",
      speaker: "aditya",
      mood: "thoughtful",
      text: [
        "Your DCF says Lumen is worth about ₹1,100 a share. Ishita wants more. The board is nervous. I'm the swing vote.",
        "Give me the downside case in one sentence, and tell me honestly what could make this deal a mistake.",
      ],
      choices: [
        {
          id: "aditya_honest",
          text: "If Lumen's churn rises two points and integration costs double, the deal destroys about ₹400 crore of value. We should cap the price and protect the team.",
          tone: "professional",
          effects: [
            decisionFx("ch6_aditya", "rigorous"),
            relFx("aditya", { trust: 14, respect: 12, influence: 6 }),
            memFx("aditya", "Gave a rigorous downside case and price discipline.", "positive", 4),
            flagFx("aditya_impressed", true),
            xpFx(70),
          ],
          next: "investor_reply",
        },
        {
          id: "aditya_vision",
          text: "The upside is strategic: Lumen's platform opens a market we can't build alone. The downside is manageable.",
          tone: "bold",
          effects: [
            decisionFx("ch6_aditya", "vision"),
            relFx("aditya", { trust: 4, respect: 5 }),
            memFx("aditya", "Pitched the strategic upside.", "neutral", 2),
            xpFx(35),
          ],
          next: "investor_reply",
        },
        {
          id: "aditya_math",
          text: "The model is the answer. At ₹1,150 a share the IRR clears our hurdle rate with a margin of safety.",
          tone: "professional",
          effects: [
            decisionFx("ch6_aditya", "model"),
            relFx("aditya", { trust: 8, respect: 8 }),
            flagFx("aditya_respected_model", true),
            xpFx(45),
          ],
          next: "investor_reply",
        },
      ],
    },
    investor_reply: {
      id: "investor_reply",
      speaker: "aditya",
      text: [
        "Hm. Northstar will vote based on the price and the protections. You've given me something to underwrite.",
        "One more thing: if this deal goes through, I'll be looking for an operator who can run the integration. Don't disappoint me.",
      ],
      choices: [{ id: "investor_end", text: "I intend to run it properly.", tone: "professional" }],
    },
    diligence_ch6: {
      id: "diligence_ch6",
      speaker: "aditya",
      text: [
        "Due diligence is where stories go to be checked against documents. I need three things verified: the cap table, the customer contracts, and the key-person risk.",
        "The bank on the north side holds the original Northbridge escrow records. Start there, then bring me what you find.",
      ],
      effects: [flagFx("due_diligence_started", true), relFx("aditya", { trust: 3 })],
      choices: [{ id: "diligence_end", text: "I'll get you the verified numbers.", tone: "professional" }],
    },
    final_ch8: {
      id: "final_ch8",
      speaker: "aditya",
      text: [
        "Northstar's vote is mine to cast. I've watched you through the diligence, the leak, and the negotiation.",
        "Whatever the board decides today, I want you to know: you're on my list. The list of people I'd back with real money.",
      ],
      effects: [relFx("aditya", { influence: 8, trust: 6 }), flagFx("aditya_backs_you", true)],
      choices: [{ id: "final_aditya_end", text: "That means a great deal, Aditya.", tone: "professional" }],
    },
  },
};

// ---------------------------------------------------------------------------
// NEHA JOSHI — Recruitment specialist
// ---------------------------------------------------------------------------
const nehaBase = makeBaseTree(
  "neha",
  [
    "I know what everyone in this building earns. I'm not going to tell you, but I know. It's a trust thing.",
    "You're trending well on the internal mobility dashboard. That's not a real dashboard. I just like saying it.",
  ],
  [
    "I'm hiring two analysts and a quant. Everyone wants the brand name; the best candidates ask about the manager. Smart candidates.",
    "If you ever want to move desks, tell me before you tell your manager. Timing is everything in internal moves.",
  ],
  [
    "I grew up in a small town where everyone knew everyone's business. Recruitment was the only job where being nosy is a professional qualification.",
    "I've placed people who are now MDs and people who left the industry to bake bread. Guess which ones are happier?",
  ],
  { minFriendship: 44 }
);

export const NEHA_TREE: DialogueTree = {
  ...nehaBase,
  nodes: {
    ...nehaBase.nodes,
    networking_ch2: {
      id: "networking_ch2",
      speaker: "neha",
      text: [
        "You're doing the thing new analysts do — head down, headphones on, hoping the work speaks for itself. It doesn't. You have to speak for it too.",
        "The Conference Centre runs a district networking evening this week. Investors, founders, recruiters. Want me to put your name down?",
      ],
      choices: [
        {
          id: "neha_yes",
          text: "Yes — put me down. I'll be there.",
          tone: "warm",
          effects: [relFx("neha", { friendship: 8, trust: 4 }), flagFx("networking_invited", true), xpFx(20)],
          next: "networking_reply",
        },
        {
          id: "neha_hesitate",
          text: "Networking feels... performative. Is it worth it?",
          tone: "neutral",
          effects: [relFx("neha", { trust: 3 }), flagFx("networking_invited", true)],
          next: "networking_reply",
        },
      ],
    },
    networking_reply: {
      id: "networking_reply",
      speaker: "neha",
      text: [
        "It is performative. So is everything here. The trick is to be genuinely curious — ask people what they're building, not what they do.",
        "Show up at the Conference Centre, find the networking lounge, and actually talk to someone. I'll introduce you if you freeze.",
      ],
      choices: [{ id: "networking_end", text: "I'll be there.", tone: "warm" }],
    },
    offer_ch7: {
      id: "offer_ch7",
      speaker: "neha",
      mood: "thoughtful",
      text: [
        "I shouldn't be telling you this, but I'm a recruiter first. A rival firm is looking for a Senior Manager. They'll pay thirty percent more than Meridian.",
        "It's leverage whether you take it or not. Do you want me to put your name forward — quietly?",
      ],
      choices: [
        {
          id: "neha_offer_use",
          text: "Put me forward. Let's see what they offer.",
          tone: "bold",
          effects: [
            decisionFx("ch7_offer", "use_leverage"),
            relFx("neha", { trust: 6, friendship: 5 }),
            flagFx("outside_offer", true),
            memFx("neha", "Asked you to put your name forward for an outside offer.", "neutral", 3),
            xpFx(40),
          ],
          next: "offer_use_reply",
        },
        {
          id: "neha_offer_decline",
          text: "No. I'm staying to win the seat here.",
          tone: "professional",
          effects: [
            decisionFx("ch7_offer", "decline"),
            relFx("neha", { respect: 8, trust: 4 }),
            relFx("vikram", { trust: 4 }),
            memFx("neha", "Turned down an outside offer to compete for promotion.", "positive", 3),
            flagFx("declined_offer", true),
            xpFx(35),
          ],
          next: "offer_decline_reply",
        },
        {
          id: "neha_offer_info",
          text: "Keep me informed, but don't submit my name yet.",
          tone: "professional",
          effects: [
            decisionFx("ch7_offer", "info_only"),
            relFx("neha", { friendship: 4 }),
            xpFx(20),
          ],
          next: "offer_decline_reply",
        },
      ],
    },
    offer_use_reply: {
      id: "offer_use_reply",
      speaker: "neha",
      text: [
        "Done. Quietly. If Meridian finds out, it didn't come from me — and if they counter-offer, take the meeting seriously.",
        "Leverage only works if you're willing to walk. Otherwise it's just gossip.",
      ],
      choices: [{ id: "offer_use_end", text: "Understood.", tone: "professional" }],
    },
    offer_decline_reply: {
      id: "offer_decline_reply",
      speaker: "neha",
      text: [
        "I respect that. Not everyone wants the seat badly enough to stay in the room for it.",
        "The offer stays warm for a month. Call me if the boardroom goes sideways.",
      ],
      choices: [{ id: "offer_decline_end", text: "Thanks, Neha.", tone: "warm" }],
    },
  },
};

// ---------------------------------------------------------------------------
// KARAN BHATIA — Rival department manager
// ---------------------------------------------------------------------------
const karanBase = makeBaseTree(
  "karan",
  [
    "Corporate finance: the department where deals go to be reviewed to death. No offence to your desk.",
    "You've got a decent instinct for risk. Annoying. I was hoping I'd have to pretend to respect you.",
  ],
  [
    "My desk brings in more revenue per head than anyone in the building. We don't need a committee to approve every trade. That's why we win.",
    "Atlas is a distraction. A shiny startup with a founder who thinks spreadsheets are a moat. If it fails, my bonus pool pays for it.",
  ],
  [
    "I didn't come from money. I came from a two-bedroom flat and a lot of people who thought I'd amount to nothing. I don't intend to prove them right.",
    "You think I'm the villain. I think I'm the only person here who says the quiet part out loud. Both can be true.",
  ],
  { minTrust: 35 }
);

export const KARAN_TREE: DialogueTree = {
  ...karanBase,
  nodes: {
    ...karanBase.nodes,
    sabotage_ch4: {
      id: "sabotage_ch4",
      speaker: "karan",
      mood: "smug",
      text: [
        "Someone's been telling stories about my desk and the Atlas files. Let me guess — the tech team's audit trail? Dev is very thorough for someone who claims not to read logs.",
        "Here's my position: I did nothing wrong. I looked at a deal that affects my bonus. You'd have done the same. So what now?",
      ],
      choices: [
        {
          id: "karan_expose",
          text: "I'm taking this to Arjun and the board. All of it.",
          tone: "bold",
          effects: [
            decisionFx("ch4_karan", "expose"),
            relFx("karan", { rivalry: 25, respect: 6 }),
            relFx("arjun", { trust: 8, respect: 8 }),
            flagFx("karan_exposed", true),
            memFx("karan", "Threatened to expose you to the board.", "negative", 4),
            xpFx(60),
          ],
          next: "karan_expose_reply",
        },
        {
          id: "karan_reconcile",
          text: "Withdraw the objection to Atlas and I'll keep your name out of the report.",
          tone: "professional",
          effects: [
            decisionFx("ch4_karan", "reconcile"),
            relFx("karan", { trust: 10, rivalry: -10, respect: 4 }),
            flagFx("karan_reconciled", true),
            memFx("karan", "Made a quiet deal over the Atlas leak.", "neutral", 3),
            xpFx(45),
          ],
          next: "karan_reconcile_reply",
        },
        {
          id: "karan_leverage",
          text: "You owe me. From now on, your desk supports Atlas without conditions.",
          tone: "bold",
          effects: [
            decisionFx("ch4_karan", "leverage"),
            relFx("karan", { rivalry: 15, influence: 8 }),
            relFx("arjun", { trust: -4 }),
            flagFx("karan_leveraged", true),
            memFx("karan", "Tried to put you under your thumb.", "negative", 3),
            xpFx(40),
          ],
          next: "karan_leverage_reply",
        },
      ],
    },
    karan_expose_reply: {
      id: "karan_expose_reply",
      speaker: "karan",
      mood: "angry",
      text: [
        "Go ahead. I'll be in the next boardroom defending my desk's numbers while you explain why a new analyst is playing detective.",
        "This isn't over. It's barely started.",
      ],
      choices: [{ id: "karan_expose_end", text: "See you at the board meeting.", tone: "bold" }],
    },
    karan_reconcile_reply: {
      id: "karan_reconcile_reply",
      speaker: "karan",
      text: [
        "Now that's the first thing you've said that sounds like a banker. I'll pull the objection. I won't pretend we're friends.",
        "But I'll owe you one. I pay my debts. Ask anyone.",
      ],
      choices: [{ id: "karan_reconcile_end", text: "I'll remember that.", tone: "professional" }],
    },
    karan_leverage_reply: {
      id: "karan_leverage_reply",
      speaker: "karan",
      mood: "smug",
      text: [
        "Cute. You think you have leverage. Let me tell you how leverage works: it's only worth something until the other side decides they don't care about the downside.",
        "I'll support the deal — for now. But you've made an enemy who knows where the bodies are buried. Sleep well.",
      ],
      choices: [{ id: "karan_leverage_end", text: "I'll manage.", tone: "bold" }],
    },
    deal_ch6: {
      id: "deal_ch6",
      speaker: "karan",
      text: [
        "I'm not here to sabotage you. I'm here to make sure my desk still has a business after this deal closes.",
        "If you're going to buy a startup, at least make sure the integration doesn't blow up my structured products book. What's your plan?",
      ],
      choices: [
        {
          id: "karan_reassure",
          text: "I'll bring your desk into the integration review from day one.",
          tone: "professional",
          effects: [relFx("karan", { trust: 8, rivalry: -6 }), flagFx("karan_coopted", true), xpFx(35)],
          next: "karan_deal_reply",
        },
        {
          id: "karan_firm",
          text: "The deal is bigger than your bonus pool. The board will decide the integration.",
          tone: "bold",
          effects: [relFx("karan", { rivalry: 8, respect: 4 }), xpFx(25)],
          next: "karan_deal_reply",
        },
      ],
    },
    karan_deal_reply: {
      id: "karan_deal_reply",
      speaker: "karan",
      text: [
        "We'll see. I've survived four CEOs and two mergers. I'm sure I'll survive you.",
        "But if you pull this off cleanly... I might even be impressed.",
      ],
      choices: [{ id: "karan_deal_end", text: "I'll take that as a maybe.", tone: "sarcastic" }],
    },
  },
};

// ---------------------------------------------------------------------------
// SANJAY MEHTA — Senior board member
// ---------------------------------------------------------------------------
const sanjayBase = makeBaseTree(
  "sanjay",
  [
    "I joined the board when Mistry was Prime Minister and the firm had forty employees. You learn patience when you've watched four cycles.",
    "You have the look of someone in a hurry. That's not a criticism. Just remember: hurry is not the same as speed.",
  ],
  [
    "I read every board pack cover to cover. It takes me three hours. It has saved this firm twice.",
    "The younger directors scan the summary page. I read the footnotes. That is where the truth lives, and where it hides.",
  ],
  [
    "Arjun is my nephew. People assume I voted for him because of that. The truth is that I voted against him the first time, and he never forgave me for being right.",
    "A family firm is a strange thing. You love it and you hold it to a higher standard than anyone else will.",
  ],
  { minTrust: 46 }
);

export const SANJAY_TREE: DialogueTree = {
  ...sanjayBase,
  nodes: {
    ...sanjayBase.nodes,
    board_ch8: {
      id: "board_ch8",
      speaker: "sanjay",
      mood: "thoughtful",
      text: [
        "Sit down. I have read the Atlas model, the diligence notes, and the two memos from people who would very much like me to read only one of them.",
        "I will ask you one question, and I want the answer you would give if your career did not depend on it. Should this board trust you with the executive floor?",
      ],
      choices: [
        {
          id: "sanjay_integrity",
          text: "Because I've told you the bad news before you asked for it — and because I've protected the people who couldn't protect themselves.",
          tone: "empathetic",
          effects: [
            decisionFx("ch8_sanjay", "integrity"),
            relFx("sanjay", { trust: 16, respect: 12 }),
            flagFx("sanjay_backs_you", true),
            memFx("sanjay", "Answered with integrity in the final board interview.", "positive", 5),
            xpFx(80),
          ],
          next: "board_sanjay_reply",
        },
        {
          id: "sanjay_results",
          text: "Because I've delivered every number this firm asked of me — and the Atlas deal works because of it.",
          tone: "bold",
          effects: [
            decisionFx("ch8_sanjay", "results"),
            relFx("sanjay", { respect: 8, trust: 4 }),
            flagFx("sanjay_respected_results", true),
            memFx("sanjay", "Answered with results and ambition.", "neutral", 3),
            xpFx(55),
          ],
          next: "board_sanjay_reply",
        },
        {
          id: "sanjay_honest_doubt",
          text: "I don't know yet. But I know what I'd do first, and I'd tell you when I was wrong.",
          tone: "neutral",
          effects: [
            decisionFx("ch8_sanjay", "humility"),
            relFx("sanjay", { trust: 10, respect: 8 }),
            flagFx("sanjay_backs_you", true),
            memFx("sanjay", "Admitted uncertainty honestly.", "positive", 4),
            xpFx(65),
          ],
          next: "board_sanjay_reply",
        },
      ],
    },
    board_sanjay_reply: {
      id: "board_sanjay_reply",
      speaker: "sanjay",
      text: [
        "Hm. The board will vote in the boardroom. I will cast my vote based on what you have done in this building, not on what you just told me.",
        "But I will say this: you remind me of someone I used to be, before I learned to be careful. Don't lose that.",
      ],
      choices: [{ id: "board_sanjay_end", text: "I'll take that to the boardroom.", tone: "professional" }],
    },
    legacy_ch8: {
      id: "legacy_ch8",
      speaker: "sanjay",
      text: [
        "A firm is not its buildings, or its logo, or its share price on a given Tuesday. It is the promises it keeps when nobody is watching.",
        "I have watched you keep those promises. The founder's pin on my display is yours. Take it.",
        "And when you sit on the executive floor, remember the people on the floors below. They are the firm. We are only its custodians.",
      ],
      effects: [
        relFx("sanjay", { trust: 10, respect: 10, friendship: 8 }),
        memFx("sanjay", "Entrusted you with the founder's legacy.", "positive", 5),
        xpFx(150),
      ],
      choices: [{ id: "legacy_sanjay_end", text: "I'll remember, Sanjay.", tone: "warm" }],
    },
  },
};

// ---------------------------------------------------------------------------
// ISHITA ROY — Startup founder
// ---------------------------------------------------------------------------
const ishitaBase = makeBaseTree(
  "ishita",
  [
    "I left a hedge fund to build a treasury platform. My old boss said I'd be back in a year. That was three years ago, and Lumen just crossed two hundred customers.",
    "You're the fifth Meridian person I've met. The first who asked about churn before asking about price. Progress.",
  ],
  [
    "I'm rebuilding the onboarding flow so a finance team can go live in a day, not a quarter. Every week, someone tells me to hire a sales team instead. I'd rather fix the product.",
    "If we join Meridian, I need to know my engineers will still be able to build. A big company can kill a product with process faster than any competitor.",
  ],
  [
    "My co-founder left last year. Not for money — for a bigger title at a bigger company. I built the rest of it with the team that stayed.",
    "People think founders are fearless. I'm terrified most days. I just have a very high tolerance for doing it anyway.",
  ],
  { minTrust: 30 }
);

export const ISHITA_TREE: DialogueTree = {
  ...ishitaBase,
  nodes: {
    ...ishitaBase.nodes,
    acquisition_ch6: {
      id: "acquisition_ch6",
      speaker: "ishita",
      mood: "thoughtful",
      text: [
        "So Meridian wants Lumen. I've seen your DCF — the one that values us at ₹1,100 a share while I'm asking for more.",
        "Before we talk price, tell me what you actually think Lumen is worth and why I should believe you.",
      ],
      choices: [
        {
          id: "ishita_dcf",
          text: "About ₹1,105 a share on standalone cash flows — and I'll show you the sensitivity. Above that, we're paying for synergies we haven't proven.",
          tone: "professional",
          effects: [
            relFx("ishita", { respect: 10, trust: 10 }),
            memFx("ishita", "Defended the DCF valuation to your face.", "positive", 4),
            flagFx("ishita_respects_rigor", true),
            xpFx(60),
          ],
          next: "acquisition_reply",
        },
        {
          id: "ishita_team",
          text: "More than the model says — because your team is the asset. I'd protect retention and earn-outs for them.",
          tone: "empathetic",
          effects: [
            relFx("ishita", { friendship: 10, trust: 12, respect: 4 }),
            memFx("ishita", "Promised to protect the Lumen team.", "positive", 4),
            flagFx("ishita_trusts_you", true),
            xpFx(60),
          ],
          next: "acquisition_reply",
        },
        {
          id: "ishita_hard",
          text: "The model is the model. Your ask is a story, and stories don't clear our hurdle rate.",
          tone: "bold",
          effects: [
            relFx("ishita", { rivalry: 12, respect: 6, trust: -2 }),
            memFx("ishita", "Took a hard line on the valuation.", "negative", 3),
            xpFx(35),
          ],
          next: "acquisition_reply",
        },
      ],
    },
    acquisition_reply: {
      id: "acquisition_reply",
      speaker: "ishita",
      text: [
        "Okay. Here's my position: I'll move on price if the structure protects my team and my customers. Earn-out tied to ARR, retention for the engineering team, and Lumen stays a standalone product for at least two years.",
        "Take that to your board. If they say yes, we have a deal.",
      ],
      choices: [{ id: "acquisition_end", text: "That's a reasonable structure. I'll take it to them.", tone: "professional" }],
    },
    founder_ch6: {
      id: "founder_ch6",
      speaker: "ishita",
      text: [
        "You know what nobody at Meridian has asked me? Why I'm selling at all.",
        "I'm not cashing out. I'm choosing a partner who can get Lumen into two hundred banks before the incumbents wake up. That's the whole pitch.",
      ],
      effects: [relFx("ishita", { friendship: 4, trust: 4 })],
      choices: [
        {
          id: "founder_ask",
          text: "So what happens to you after the deal closes?",
          tone: "empathetic",
          effects: [relFx("ishita", { friendship: 8, trust: 6 }), memFx("ishita", "Asked what happens to you after the deal.", "positive", 3), xpFx(30)],
          next: "founder_reply",
        },
        {
          id: "founder_close",
          text: "Then let's make sure the board sees it that way.",
          tone: "professional",
          effects: [xpFx(15)],
          next: "founder_reply",
        },
      ],
    },
    founder_reply: {
      id: "founder_reply",
      speaker: "ishita",
      text: [
        "I stay for twenty-four months as CEO of the Lumen business unit, reporting to whoever runs the integration. If that's you — don't make me regret it.",
        "Now go and do your job. I'll do mine.",
      ],
      choices: [{ id: "founder_end", text: "Deal.", tone: "professional" }],
    },
    final_ch8: {
      id: "final_ch8",
      speaker: "ishita",
      text: [
        "Whatever the board decides, I'm glad it was you across the table. You argue like someone who's actually listening.",
        "If the deal goes through, come and see me. We'll build something worth the price.",
      ],
      effects: [relFx("ishita", { friendship: 6, trust: 6 })],
      choices: [{ id: "final_ishita_end", text: "Looking forward to it, Ishita.", tone: "warm" }],
    },
  },
};

export const CAST3_TREES: DialogueTree[] = [ADITYA_TREE, NEHA_TREE, KARAN_TREE, SANJAY_TREE, ISHITA_TREE];
