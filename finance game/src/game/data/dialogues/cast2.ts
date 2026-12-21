import type { DialogueTree } from "@/game/types";
import { decisionFx, flagFx, makeBaseTree, memFx, relFx, xpFx } from "./base";

// ---------------------------------------------------------------------------
// MEERA KHANNA — Investment banking mentor
// ---------------------------------------------------------------------------
const meeraBase = makeBaseTree(
  "meera",
  [
    "I closed my first deal at 26 and cried in the taxi afterwards. Not from joy. From exhaustion. Nobody tells you that part.",
    "You're asking better questions than you were last week. In this business, that's the only promotion that compounds.",
  ],
  [
    "I'm mapping the Lumen cap table and the earn-out mechanics. The price gets the headlines; the structure decides who wins.",
    "If a founder tells you the valuation is non-negotiable, they're negotiating. Everything after 'non-negotiable' is the negotiation.",
  ],
  [
    "I don't have a family in this city. I have a deal book and a very good espresso machine. Some days I'm not sure which one I chose.",
    "The partners who lasted didn't do it by being the smartest. They did it by being the person others trusted in the room when things went wrong.",
  ],
  { minTrust: 40 }
);

export const MEERA_TREE: DialogueTree = {
  ...meeraBase,
  nodes: {
    ...meeraBase.nodes,
    mentor_ch3: {
      id: "mentor_ch3",
      speaker: "meera",
      text: [
        "Riya tells me you're building the Lumen DCF. Good. Let's see if you understand what you're doing or if you're just filling cells.",
        "The explicit forecast is five years. WACC 12.5%, terminal growth 3.5%, net cash ₹120 crore, four crore shares. Where does most of the value come from?",
      ],
      choices: [
        {
          id: "meera_tv",
          text: "The terminal value — so the WACC and growth assumptions matter most.",
          tone: "professional",
          effects: [
            relFx("meera", { respect: 10, trust: 6 }),
            memFx("meera", "Understood that terminal value dominates the DCF.", "positive", 3),
            flagFx("meera_impressed", true),
            xpFx(45),
          ],
          next: "mentor_reply",
        },
        {
          id: "meera_forecast",
          text: "The five-year forecast — that's the part we can actually control.",
          tone: "neutral",
          effects: [relFx("meera", { respect: 3, trust: 2 }), xpFx(20)],
          next: "mentor_reply",
        },
        {
          id: "meera_unsure",
          text: "I'll build it and see what the numbers say.",
          tone: "neutral",
          effects: [relFx("meera", { trust: 3 }), xpFx(15)],
          next: "mentor_reply",
        },
      ],
    },
    mentor_reply: {
      id: "mentor_reply",
      speaker: "meera",
      text: [
        "Build the model on the startup hub whiteboard if you want somewhere quiet — or your workstation. When you have a number, bring it to me before you show Riya.",
        "And build the sensitivity table. A single-point valuation is a guess wearing a tie.",
      ],
      choices: [{ id: "mentor_end", text: "I'll bring you the model.", tone: "professional" }],
    },
    boardroom_ch3: {
      id: "boardroom_ch3",
      speaker: "meera",
      mood: "thoughtful",
      text: [
        "Welcome to the boardroom. Today you present your DCF as if Sanjay Mehta were sitting at the head of that table.",
        "First question a board member will ask: 'Lumen's founder says the company is worth ₹1,450 a share. Your model says around ₹1,100. Why should we believe you?'",
      ],
      choices: [
        {
          id: "meera_sensitivity",
          text: "Because the model shows the range, not just the point — and at ₹1,450 the implied exit multiple is unrealistic.",
          tone: "professional",
          effects: [
            decisionFx("ch3_board", "sensitivity"),
            relFx("meera", { respect: 12, trust: 8 }),
            memFx("meera", "Handled the boardroom challenge with a sensitivity range.", "positive", 4),
            flagFx("ch3_board_passed", true),
            xpFx(60),
          ],
          next: "boardroom_reply",
        },
        {
          id: "meera_conviction",
          text: "Because our assumptions are conservative and our WACC reflects Lumen's true risk.",
          tone: "bold",
          effects: [
            decisionFx("ch3_board", "conviction"),
            relFx("meera", { respect: 8, trust: 4 }),
            memFx("meera", "Defended the DCF with conviction.", "neutral", 2),
            flagFx("ch3_board_passed", true),
            xpFx(45),
          ],
          next: "boardroom_reply",
        },
        {
          id: "meera_defer",
          text: "The founder's price includes synergies we haven't modelled yet.",
          tone: "neutral",
          effects: [
            decisionFx("ch3_board", "defer"),
            relFx("meera", { respect: -2, trust: 2 }),
            memFx("meera", "Deferred instead of defending the valuation.", "negative", 2),
            flagFx("ch3_board_passed", true),
            xpFx(25),
          ],
          next: "boardroom_reply",
        },
      ],
    },
    boardroom_reply: {
      id: "boardroom_reply",
      speaker: "meera",
      text: [
        "Good. You didn't freeze. That's most of the job.",
        "The rest is repetition. Present it to a real board in Chapter 7 and you'll be ready.",
      ],
      choices: [{ id: "boardroom_end", text: "Thank you for the push, Meera.", tone: "professional" }],
    },
    atlas_ch6: {
      id: "atlas_ch6",
      speaker: "meera",
      text: [
        "This is the real thing now. Lumen's founder is in the Launchpad Hub. Aditya Verma is watching from the board. Arjun wants a recommendation by tonight.",
        "I'll give you one piece of advice before you walk in: anchor with a number you can defend, then negotiate the structure — earn-out, team retention, capex commitments.",
      ],
      choices: [
        {
          id: "meera_anchor",
          text: "Anchor on the DCF value, not on her ask.",
          tone: "professional",
          effects: [relFx("meera", { respect: 8, trust: 5 }), flagFx("atlas_anchored", true), xpFx(35)],
          next: "atlas_reply",
        },
        {
          id: "meera_relationship",
          text: "Build trust with Ishita first. A founder who trusts us will share the real numbers.",
          tone: "empathetic",
          effects: [
            relFx("meera", { respect: 6, trust: 6, friendship: 4 }),
            relFx("ishita", { friendship: 6, trust: 6 }),
            flagFx("atlas_relationship", true),
            xpFx(35),
          ],
          next: "atlas_reply",
        },
      ],
    },
    atlas_reply: {
      id: "atlas_reply",
      speaker: "meera",
      text: [
        "Good. One more thing: whatever you promise Ishita, write it down. In this business, memory is a negotiating position.",
      ],
      choices: [{ id: "atlas_meera_end", text: "Understood.", tone: "professional" }],
    },
    final_ch8: {
      id: "final_ch8",
      speaker: "meera",
      text: [
        "I've seen analysts who were smarter than you and nowhere near as ready.",
        "I'm putting my name behind yours in that boardroom. Don't make me look like a poor judge of character.",
      ],
      effects: [relFx("meera", { trust: 8, respect: 6 }), flagFx("meera_backs_you", true)],
      choices: [{ id: "final_meera_end", text: "I won't forget this, Meera.", tone: "warm" }],
    },
  },
};

// ---------------------------------------------------------------------------
// RAHUL SETHI — Marketing manager
// ---------------------------------------------------------------------------
const rahulBase = makeBaseTree(
  "rahul",
  [
    "I once turned a earnings miss into a brand campaign. The stock fell 4%, the hashtag trended. You're welcome.",
    "You're doing the 'serious analyst' face. Loosen the jaw. People trust someone who looks like they slept.",
  ],
  [
    "I'm planning the firm's culture campaign. The tagline is 'Meridian Means More'. Finance says it means more cost.",
    "Half my job is making numbers digestible. Your models are brilliant and unreadable. We should talk.",
  ],
  [
    "My family wanted me to be a doctor. I chose advertising. At every wedding, someone asks when I'll get a real job.",
    "Here's the secret: I love it here. Not the bank — the people. You'd be surprised how far that gets you.",
  ],
  { minFriendship: 45 }
);

export const RAHUL_TREE: DialogueTree = {
  ...rahulBase,
  nodes: {
    ...rahulBase.nodes,
    party_ch2: {
      id: "party_ch2",
      speaker: "rahul",
      mood: "happy",
      text: [
        "Big news: the quarterly celebration is on at the Conference Centre! Investors, clients, and — crucially — free canapés.",
        "You should come. Not for the canapés. Half the deals in this district begin with someone deciding they like you.",
      ],
      choices: [
        {
          id: "party_accept",
          text: "I'll be there. What's the dress code?",
          tone: "warm",
          effects: [
            relFx("rahul", { friendship: 8, trust: 4 }),
            flagFx("party_invited", true),
            xpFx(20),
          ],
          next: "party_reply",
        },
        {
          id: "party_busy",
          text: "I'm swamped with the Q3 work. Rain check?",
          tone: "neutral",
          effects: [relFx("rahul", { friendship: -2 }), xpFx(5)],
          next: "party_busy_reply",
        },
      ],
    },
    party_reply: {
      id: "party_reply",
      speaker: "rahul",
      text: [
        "Smart casual. Think 'I have a personality but I also have a 401k'. The networking lounge on the east side is where the interesting people hide.",
        "Find me there. I'll introduce you to someone who matters.",
      ],
      choices: [{ id: "party_end", text: "I'll see you at the Conference Centre.", tone: "warm" }],
    },
    party_busy_reply: {
      id: "party_busy_reply",
      speaker: "rahul",
      text: [
        "Rain check it is. But between us? The people who get promoted are the ones who show up when the work is done, not the ones who stay late doing it.",
        "The offer stands.",
      ],
      choices: [{ id: "party_busy_end", text: "Noted, Rahul.", tone: "neutral" }],
    },
    gala_ch4: {
      id: "gala_ch4",
      speaker: "rahul",
      text: [
        "The charity gala is tonight at the Conference Centre. I got the CEO to RSVP — a miracle I'm still recovering from.",
        "I need someone who can talk numbers to the donors without making them feel audited. That's you. And there's a board member there I want you to meet.",
      ],
      choices: [
        {
          id: "gala_accept",
          text: "I'm in. Point me at the donors.",
          tone: "warm",
          effects: [
            relFx("rahul", { friendship: 10, trust: 8 }),
            flagFx("gala_accepted", true),
            xpFx(30),
          ],
          next: "gala_reply",
        },
        {
          id: "gala_decline",
          text: "I'll stop by, but I can't stay long.",
          tone: "neutral",
          effects: [relFx("rahul", { friendship: 2 }), flagFx("gala_accepted", true)],
          next: "gala_reply",
        },
      ],
    },
    gala_reply: {
      id: "gala_reply",
      speaker: "rahul",
      text: [
        "Excellent! The networking lounge is the place to be. Wear the good watch. Actually, wear the watch that starts conversations.",
        "And if anyone asks about the market, smile and say 'cautiously optimistic'. Works every time.",
      ],
      choices: [{ id: "gala_end", text: "Cautiously optimistic. Got it.", tone: "warm" }],
    },
  },
};

// ---------------------------------------------------------------------------
// PRIYA NAIR — Senior financial analyst
// ---------------------------------------------------------------------------
const priyaBase = makeBaseTree(
  "priya",
  [
    "I colour-code my colour-coding. You can judge me, but my models reconcile on the first try.",
    "There's a special circle of hell for people who hard-code values into a spreadsheet. I'm told it's next to the one for circular references.",
  ],
  [
    "I'm cleaning up the department's model library. Two of the files are older than Kabir and twice as fragile.",
    "If you ever need a second pair of eyes before a committee, ask. I'd rather review it at 6 p.m. than defend it at 9 a.m.",
  ],
  [
    "I turned down a private equity offer last year. More money, less sleep, worse people. My mother still brings it up at dinner.",
    "I stay because Vikram protects his team from the worst of the politics. He'd never say it, and I'd never tell him I noticed.",
  ],
  { minFriendship: 40 }
);

export const PRIYA_TREE: DialogueTree = {
  ...priyaBase,
  nodes: {
    ...priyaBase.nodes,
    rumor_talk: {
      id: "rumor_talk",
      speaker: "priya",
      text: [
        "The 'role evolution' memo? I saw the headcount file before it was locked. Support functions, ten percent, effective next quarter.",
        "I don't gossip. I just think people should know before their access badge stops working.",
      ],
      effects: [
        flagFx("rumor_priya", true),
        relFx("priya", { trust: 4 }),
        xpFx(25),
      ],
      choices: [{ id: "rumor_priya_end", text: "Thanks for telling me, Priya.", tone: "professional" }],
    },
    help_ch2: {
      id: "help_ch2",
      speaker: "priya",
      text: [
        "I have a favour to ask. I'm rebuilding the WACC template for the department and I need a sanity check on Meridian's own numbers.",
        "Market cap, beta, cost of debt, tax. If you can work through the cost of capital with me, I'll owe you one.",
      ],
      choices: [
        {
          id: "help_yes",
          text: "Show me the data. I'll work through it.",
          tone: "professional",
          effects: [relFx("priya", { trust: 8, respect: 5 }), flagFx("wacc_help_accepted", true), xpFx(25)],
          next: "help_reply",
        },
        {
          id: "help_later",
          text: "Give me a little time — I'll come back to it.",
          tone: "neutral",
          effects: [relFx("priya", { trust: 2 }), flagFx("wacc_help_accepted", true)],
          next: "help_reply",
        },
      ],
    },
    help_reply: {
      id: "help_reply",
      speaker: "priya",
      text: [
        "Use the finance whiteboard in the meeting room — it has the market data card pinned to it. Or the startup hub board if you want quiet.",
        "Take your time. Accuracy over speed. Always.",
      ],
      choices: [{ id: "help_end", text: "I'll get it done.", tone: "professional" }],
    },
    model_review_ch3: {
      id: "model_review_ch3",
      speaker: "priya",
      text: [
        "I looked at your Lumen DCF. The mechanics are clean. The structure is... clean too. That's the problem.",
        "If the board asks how sensitive the value is to WACC, what do you show them?",
      ],
      choices: [
        {
          id: "review_sensitivity",
          text: "A sensitivity table — WACC against terminal growth, with the per-share value in each cell.",
          tone: "professional",
          effects: [
            relFx("priya", { respect: 10, trust: 8 }),
            memFx("priya", "Built the right sensitivity analysis for Lumen.", "positive", 3),
            flagFx("priya_impressed", true),
            xpFx(50),
          ],
          next: "model_review_reply",
        },
        {
          id: "review_single",
          text: "A single base-case number. The board wants clarity.",
          tone: "neutral",
          effects: [relFx("priya", { respect: 2 }), xpFx(15)],
          next: "model_review_reply",
        },
        {
          id: "review_scenarios",
          text: "Three scenarios — bear, base, bull — with the assumptions behind each.",
          tone: "professional",
          effects: [relFx("priya", { respect: 8, trust: 5 }), flagFx("priya_impressed", true), xpFx(40)],
          next: "model_review_reply",
        },
      ],
    },
    model_review_reply: {
      id: "model_review_reply",
      speaker: "priya",
      text: [
        "Right. A single number is where judgement goes to hide.",
        "Add the sensitivity grid. If you want, I'll check the formulas before Meera sees it.",
      ],
      choices: [{ id: "model_review_end", text: "I'd appreciate that, Priya.", tone: "professional" }],
    },
    burnout_ch5: {
      id: "burnout_ch5",
      speaker: "priya",
      mood: "sad",
      text: [
        "I've been here until midnight every night this week. I keep thinking if I fix one more model, I'll finally feel ahead.",
        "How do you switch off? Genuine question. I'm told it's a skill.",
      ],
      choices: [
        {
          id: "burnout_care",
          text: "You don't have to be the person who fixes everything. Let someone else carry it tonight.",
          tone: "empathetic",
          effects: [
            relFx("priya", { friendship: 10, trust: 10 }),
            memFx("priya", "Checked on you when you were burning out.", "positive", 4),
            flagFx("priya_supported", true),
            xpFx(40),
          ],
          next: "burnout_reply",
        },
        {
          id: "burnout_work",
          text: "I focus on the next task and deal with the rest later.",
          tone: "neutral",
          effects: [relFx("priya", { friendship: 2, trust: 2 }), xpFx(10)],
          next: "burnout_reply",
        },
      ],
    },
    burnout_reply: {
      id: "burnout_reply",
      speaker: "priya",
      text: [
        "Hm. Maybe I'll leave at seven tonight. Maybe even six-thirty. Don't tell anyone.",
        "Thanks. I don't say that often.",
      ],
      effects: [relFx("priya", { friendship: 3 })],
      choices: [{ id: "burnout_end", text: "Your secret's safe.", tone: "warm" }],
    },
  },
};

// ---------------------------------------------------------------------------
// DEV PATEL — Technology team lead
// ---------------------------------------------------------------------------
const devBase = makeBaseTree(
  "dev",
  [
    "I automated my stand-up updates. My manager thinks I'm extremely concise now.",
    "You look like someone who still uses VLOOKUP. Don't worry, I won't tell the spreadsheet police.",
  ],
  [
    "I'm building a risk dashboard that predicts covenant breaches two quarters ahead. It's either brilliant or a very expensive horoscope.",
    "The order book data is messy. If the numbers look too clean in a report, someone has been 'helping' the data.",
  ],
  [
    "I'm an angel investor in three startups. One is doing well. One is a very expensive lesson. One is a WhatsApp group that occasionally sends money.",
    "If the bank thing gets boring, come build something. The best people here are the ones who could leave and choose not to.",
  ],
  { minFriendship: 45 }
);

export const DEV_TREE: DialogueTree = {
  ...devBase,
  nodes: {
    ...devBase.nodes,
    rumor_talk: {
      id: "rumor_talk",
      speaker: "dev",
      text: [
        "The 'role evolution' thing? I saw a new access group provisioned for an external 'workforce optimisation' consultant. That's a fancy way of saying restructuring firm.",
        "I can't prove anything yet. But nobody hires consultants to hand out compliments.",
      ],
      effects: [flagFx("rumor_dev", true), relFx("dev", { trust: 4 }), xpFx(25)],
      choices: [{ id: "rumor_dev_end", text: "That's more than enough to go on.", tone: "professional" }],
    },
    leak_ch5: {
      id: "leak_ch5",
      speaker: "dev",
      mood: "nervous",
      text: [
        "I found something bad in the Atlas data room. Someone on Karan's desk copied the deal model two nights ago — and the permissions were changed to hide it.",
        "I can pull the audit trail. But if I'm wrong, or if Karan finds out, I'm the one who gets fired for 'unauthorised access'.",
      ],
      choices: [
        {
          id: "leak_investigate",
          text: "Pull the audit trail. I'll make sure your name stays out of it.",
          tone: "professional",
          effects: [
            flagFx("leak_evidence", true),
            relFx("dev", { trust: 12, friendship: 6 }),
            memFx("dev", "Agreed to quietly pull the audit trail.", "positive", 3),
            xpFx(55),
          ],
          next: "leak_reply",
        },
        {
          id: "leak_official",
          text: "Report it through official channels with me. Full transparency.",
          tone: "bold",
          effects: [
            flagFx("leak_evidence", true),
            flagFx("leak_official", true),
            relFx("dev", { trust: 6, respect: 6 }),
            xpFx(40),
          ],
          next: "leak_reply",
        },
        {
          id: "leak_drop",
          text: "Too risky. Let's not touch it.",
          tone: "neutral",
          effects: [
            relFx("dev", { trust: -4 }),
            memFx("dev", "Chose not to pursue the data leak.", "neutral", 2),
            xpFx(10),
          ],
          next: "leak_reply",
        },
      ],
    },
    leak_reply: {
      id: "leak_reply",
      speaker: "dev",
      text: [
        "Okay. I'll have something on your terminal in an hour. And hey — whatever happens, I'm on your side of this one.",
        "Karan's smart, but he's never had to hide anything from a data engineer.",
      ],
      choices: [{ id: "leak_end", text: "Thanks, Dev. Stay safe.", tone: "warm" }],
    },
  },
};

// ---------------------------------------------------------------------------
// SNEHA RAO — Corporate communications manager
// ---------------------------------------------------------------------------
const snehaBase = makeBaseTree(
  "sneha",
  [
    "Everything you say in this building is a quote waiting to happen. That's not cynicism; it's job security.",
    "You're learning the first rule of corporate life: the story people tell about the numbers travels faster than the numbers.",
  ],
  [
    "I'm drafting three versions of the same announcement: one for the board, one for the staff, and one for the press. They agree on very little.",
    "My job is to make sure the version people read after the meeting matches the one that was decided in the meeting. Ideally.",
  ],
  [
    "I was a financial journalist before this. I left because I got tired of writing about decisions after everyone had made them.",
    "Some people here think communications is spin. I think it's translation. If the truth can't be understood, it might as well be a lie.",
  ],
  { minTrust: 40 }
);

export const SNEHA_TREE: DialogueTree = {
  ...snehaBase,
  nodes: {
    ...snehaBase.nodes,
    rumor_talk: {
      id: "rumor_talk",
      speaker: "sneha",
      mood: "thoughtful",
      text: [
        "You've been talking to people. Good — that means Ananya sent you, which means she trusts you.",
        "Yes, there's a restructuring memo. Leadership wants it framed as 'role evolution'. I want it framed as the truth. We're negotiating over adjectives.",
      ],
      effects: [flagFx("rumor_sneha", true), relFx("sneha", { trust: 4 }), xpFx(25)],
      choices: [
        {
          id: "sneha_press",
          text: "If leadership won't say it clearly, someone else will.",
          tone: "bold",
          effects: [relFx("sneha", { respect: 5 }), flagFx("sneha_pressure", true)],
          next: "rumor_sneha_reply",
        },
        {
          id: "sneha_help",
          text: "Let me see the draft. Maybe I can help make it honest.",
          tone: "professional",
          effects: [relFx("sneha", { trust: 6, respect: 4 })],
          next: "rumor_sneha_reply",
        },
      ],
    },
    rumor_sneha_reply: {
      id: "rumor_sneha_reply",
      speaker: "sneha",
      text: [
        "Take what you've learned back to Ananya. How she uses it will tell you what kind of place this is.",
        "And remember: I never said any of this.",
      ],
      choices: [{ id: "rumor_sneha_end", text: "Off the record. Understood.", tone: "professional" }],
    },
    crisis_comms_ch5: {
      id: "crisis_comms_ch5",
      speaker: "sneha",
      mood: "nervous",
      text: [
        "The wires are running a story that Meridian is overexposed to the Atlas deal. The share price is down 6% and it's not even lunch.",
        "I can draft a holding statement that says nothing for four hours. Or I can advise Arjun to disclose everything, take the hit, and control the narrative by telling the truth first. Which is it?",
      ],
      choices: [
        {
          id: "comms_truth",
          text: "Disclose everything. Get ahead of it with the real numbers.",
          tone: "bold",
          effects: [
            decisionFx("ch5_comms", "disclose"),
            relFx("sneha", { trust: 12, respect: 10, friendship: 6 }),
            memFx("sneha", "Chose full disclosure during the crisis.", "positive", 4),
            flagFx("comms_disclosed", true),
            xpFx(50),
          ],
          next: "crisis_comms_reply",
        },
        {
          id: "comms_hold",
          text: "Hold the line. Give nothing until the board has met.",
          tone: "neutral",
          effects: [
            decisionFx("ch5_comms", "hold"),
            relFx("sneha", { trust: 4, respect: 2 }),
            memFx("sneha", "Chose to hold the line with the press.", "neutral", 2),
            flagFx("comms_held", true),
            xpFx(30),
          ],
          next: "crisis_comms_reply",
        },
        {
          id: "comms_numbers",
          text: "Lead with the new WACC and a concrete capital plan. Numbers calm markets faster than adjectives.",
          tone: "professional",
          effects: [
            decisionFx("ch5_comms", "numbers"),
            relFx("sneha", { trust: 8, respect: 8 }),
            flagFx("comms_numbers", true),
            xpFx(40),
          ],
          next: "crisis_comms_reply",
        },
      ],
    },
    crisis_comms_reply: {
      id: "crisis_comms_reply",
      speaker: "sneha",
      text: [
        "All right. I'll write it that way and put my name on it too.",
        "If this goes badly, at least we'll both be unemployable together.",
      ],
      choices: [{ id: "crisis_comms_end", text: "Let's make sure it doesn't.", tone: "professional" }],
    },
    final_ch8: {
      id: "final_ch8",
      speaker: "sneha",
      text: [
        "The statement is drafted either way. The only variable is which version of you it describes.",
        "Make sure the person in the boardroom today is the same one the staff would recognise. That's the whole job.",
      ],
      effects: [relFx("sneha", { trust: 5 })],
      choices: [{ id: "final_sneha_end", text: "I'll keep that in mind.", tone: "professional" }],
    },
  },
};

export const CAST2_TREES: DialogueTree[] = [MEERA_TREE, RAHUL_TREE, PRIYA_TREE, DEV_TREE, SNEHA_TREE];
