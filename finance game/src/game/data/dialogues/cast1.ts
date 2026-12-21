import type { DialogueTree } from "@/game/types";
import { decisionFx, flagFx, makeBaseTree, memFx, relFx, xpFx } from "./base";

// ---------------------------------------------------------------------------
// ARJUN MEHTA — CEO
// ---------------------------------------------------------------------------
const arjunBase = makeBaseTree(
  "arjun",
  [
    "I started at a desk smaller than yours, in a firm that no longer exists. The only advantage I had was that I read everything.",
    "You want to know the difference between a good analyst and a great one? The good one is right. The great one knows when they might be wrong.",
  ],
  [
    "I am negotiating the Atlas acquisition. Lumen Systems has technology we need and a founder who knows it.",
    "My board wants certainty. Markets never give it. So I build the case around what survives being wrong.",
  ],
  [
    "My father — Sanjay's brother — told me a balance sheet never lies. He was wrong. People lie on balance sheets all the time, legally.",
    "I keep a photograph of my first office in my desk. Not for nostalgia. To remember how small a decision can start.",
  ],
  { minTrust: 45 }
);

export const ARJUN_TREE: DialogueTree = {
  ...arjunBase,
  nodes: {
    ...arjunBase.nodes,
    crisis_ch5: {
      id: "crisis_ch5",
      speaker: "arjun",
      mood: "thoughtful",
      text: [
        "The market has repriced risk overnight. Our old hurdle rate is a museum piece.",
        "I need a decision, not a lecture. Do we tell the street everything, or do we hold the line until the board meets?",
      ],
      choices: [
        {
          id: "crisis_transparent",
          text: "Tell the street everything — with a credible plan.",
          tone: "professional",
          effects: [
            decisionFx("ch5_truth", "transparent"),
            relFx("arjun", { respect: 10, trust: 8, rivalry: 2 }),
            memFx("arjun", "Chose transparency in the market crisis.", "positive", 3),
            flagFx("crisis_transparent", true),
            xpFx(40),
          ],
          next: "crisis_reply",
        },
        {
          id: "crisis_contain",
          text: "Contain it. We brief the board first and manage the narrative.",
          tone: "bold",
          effects: [
            decisionFx("ch5_truth", "contain"),
            relFx("arjun", { trust: 4, respect: 4, friendship: -2 }),
            relFx("sneha", { friendship: -6, trust: -4 }),
            memFx("arjun", "Backed a controlled narrative during the crisis.", "neutral", 3),
            flagFx("crisis_contained", true),
            xpFx(30),
          ],
          next: "crisis_reply",
        },
        {
          id: "crisis_escalate",
          text: "Recalculate the hurdle rate first. Then let the numbers speak.",
          tone: "professional",
          effects: [
            decisionFx("ch5_truth", "numbers_first"),
            relFx("arjun", { respect: 8, trust: 5 }),
            flagFx("crisis_numbers", true),
            xpFx(35),
          ],
          next: "crisis_reply",
        },
      ],
    },
    crisis_reply: {
      id: "crisis_reply",
      speaker: "arjun",
      text: [
        "Hm. I don't know yet if that was the right answer. I know it was an answer.",
        "Riya is running the recalculated WACC. Bring me the number and a recommendation before the board call.",
      ],
      choices: [{ id: "crisis_end", text: "I'll be back before the call.", tone: "professional" }],
    },
    atlas_ch6: {
      id: "atlas_ch6",
      speaker: "arjun",
      mood: "thoughtful",
      text: [
        "Lumen's founder wants a headline price. The board wants a bargain. I want a company that still works in three years.",
        "You've seen the model. What would you do: pay up and protect the team, or walk away and build it ourselves?",
      ],
      choices: [
        {
          id: "atlas_pay",
          text: "Pay a fair price and protect Lumen's team. The people are the asset.",
          tone: "empathetic",
          effects: [
            decisionFx("ch6_atlas", "protect"),
            relFx("arjun", { trust: 6, respect: 5 }),
            relFx("ishita", { friendship: 8, trust: 10 }),
            memFx("arjun", "Argued for protecting Lumen's team in the acquisition.", "positive", 2),
            flagFx("atlas_team_protected", true),
            xpFx(40),
          ],
          next: "atlas_reply",
        },
        {
          id: "atlas_hard",
          text: "Pay the lowest price the model supports. Synergies are our reward.",
          tone: "bold",
          effects: [
            decisionFx("ch6_atlas", "hardball"),
            relFx("arjun", { respect: 6, trust: 3 }),
            relFx("ishita", { friendship: -8, trust: -6, rivalry: 8 }),
            memFx("arjun", "Took a hard line in the Lumen negotiation.", "neutral", 2),
            flagFx("atlas_hardball", true),
            xpFx(35),
          ],
          next: "atlas_reply",
        },
        {
          id: "atlas_walk",
          text: "Walk away. The valuation is too rich for the risk.",
          tone: "professional",
          effects: [
            decisionFx("ch6_atlas", "walk"),
            relFx("arjun", { respect: 2, trust: -4 }),
            relFx("ishita", { friendship: -4 }),
            memFx("arjun", "Recommended walking away from Lumen.", "negative", 2),
            flagFx("atlas_walked", true),
            xpFx(25),
          ],
          next: "atlas_reply",
        },
      ],
    },
    atlas_reply: {
      id: "atlas_reply",
      speaker: "arjun",
      text: [
        "Noted. I'll carry that into the board meeting — with your name attached to it.",
        "Get some sleep. The next forty-eight hours decide the next ten years.",
      ],
      choices: [{ id: "atlas_end", text: "Understood.", tone: "professional" }],
    },
    final_ch8: {
      id: "final_ch8",
      speaker: "arjun",
      mood: "thoughtful",
      text: [
        "The board is split. Sanjay is undecided, which for him is a speech.",
        "Before I walk in there, tell me plainly: should the board approve Atlas, and should I back you for the executive floor?",
      ],
      choices: [
        {
          id: "final_approve",
          text: "Approve Atlas — with the team protections and the hurdle rate we modelled.",
          tone: "professional",
          effects: [
            decisionFx("ch8_vote", "approve"),
            flagFx("board_vote_public", "approve"),
            xpFx(40),
          ],
          next: "final_approve_reply",
        },
        {
          id: "final_conditional",
          text: "Approve it only if the board gets independent diligence and a break fee.",
          tone: "bold",
          effects: [
            decisionFx("ch8_vote", "conditional"),
            flagFx("board_vote_public", "conditional"),
            xpFx(40),
          ],
          next: "final_conditional_reply",
        },
        {
          id: "final_reject",
          text: "Reject it. We are overpaying for a story we can build ourselves.",
          tone: "bold",
          effects: [
            decisionFx("ch8_vote", "reject"),
            flagFx("board_vote_public", "reject"),
            xpFx(30),
          ],
          next: "final_reject_reply",
        },
      ],
    },
    final_approve_reply: {
      id: "final_approve_reply",
      speaker: "arjun",
      text: [
        "Confident. Good. Confidence is cheap until the closing dinner, and then it costs everything.",
        "Watch what Sanjay does with his hands when he disagrees. You'll learn more than from his words.",
      ],
      choices: [{ id: "final_approve_end", text: "I'll head to the boardroom.", tone: "professional" }],
    },
    final_conditional_reply: {
      id: "final_conditional_reply",
      speaker: "arjun",
      text: [
        "Diligence and a break fee. That's not the answer a deal team wants, but it may be the answer the board needs.",
        "Sanjay respects a person who prices uncertainty honestly. Use that.",
      ],
      choices: [{ id: "final_cond_end", text: "I'll head to the boardroom.", tone: "professional" }],
    },
    final_reject_reply: {
      id: "final_reject_reply",
      speaker: "arjun",
      mood: "angry",
      text: [
        "You're telling me to walk away from the only asset that keeps us relevant. I hope your model is braver than your instinct.",
        "Present it to the board. If you're going to kill the deal, do it in the room, not in the hallway.",
      ],
      choices: [{ id: "final_reject_end", text: "I intend to.", tone: "bold" }],
    },
    legacy_ch8: {
      id: "legacy_ch8",
      speaker: "arjun",
      mood: "thoughtful",
      text: [
        "When I was your age, I thought the corner office was the finish line. It is a starting gun with worse coffee.",
        "You've earned a seat at this table. Not because you were right every time — because you stayed in the room when it was hard.",
        "Welcome to the executive floor.",
      ],
      effects: [
        relFx("arjun", { trust: 12, respect: 12, friendship: 8, influence: 10 }),
        memFx("arjun", "Won a place on the executive floor.", "positive", 5),
        xpFx(200),
      ],
      choices: [{ id: "legacy_end", text: "Thank you, Arjun. I won't waste it.", tone: "warm" }],
    },
  },
};

// ---------------------------------------------------------------------------
// RIYA KAPOOR — CFO
// ---------------------------------------------------------------------------
const riyaBase = makeBaseTree(
  "riya",
  [
    "I sleep four hours and still beat the market open. Don't romanticise it — automate something instead.",
    "You handled that quarter better than most analysts I've had. Don't let it go to your head; let it go to your model.",
  ],
  [
    "I'm rebuilding our cost of capital under three scenarios. If the board asks for a single number, I want to be able to defend all three.",
    "The most dangerous line in any deck is the one labelled 'management case'. Read it like an auditor.",
  ],
  [
    "At 28 I was running a credit book through a crisis I didn't understand. I learned that being the smartest person in the room is useless if you're also the loudest.",
    "I don't mentor people who want a mirror. I mentor people who want a sparring partner. So far, you're the latter.",
  ],
  { minTrust: 38 }
);

export const RIYA_TREE: DialogueTree = {
  ...riyaBase,
  nodes: {
    ...riyaBase.nodes,
    cfo_lunch_ch2: {
      id: "cfo_lunch_ch2",
      speaker: "riya",
      text: [
        "You survived your first week. Most people are still hiding in the pantry.",
        "Over lunch you'll tell me what you think of our Q3 numbers — not the headline, the thing nobody wants to say out loud.",
      ],
      choices: [
        {
          id: "cfo_lunch_insight",
          text: "Margins are strong, but the receivables are growing faster than revenue.",
          tone: "professional",
          effects: [
            relFx("riya", { trust: 10, respect: 10 }),
            memFx("riya", "Spotted the receivables issue over lunch.", "positive", 3),
            flagFx("found_receivables_risk", true),
            xpFx(50),
          ],
          next: "cfo_lunch_reply",
        },
        {
          id: "cfo_lunch_safe",
          text: "The headline is good: revenue up, margins up, debt down.",
          tone: "neutral",
          effects: [
            relFx("riya", { trust: 2, respect: 2 }),
            memFx("riya", "Gave a safe summary of the quarter.", "neutral", 1),
          ],
          next: "cfo_lunch_reply",
        },
        {
          id: "cfo_lunch_ask",
          text: "I'd rather hear what you think the thing nobody says out loud is.",
          tone: "empathetic",
          effects: [
            relFx("riya", { friendship: 5, trust: 4 }),
            memFx("riya", "Asked for her read on the quarter.", "positive", 2),
          ],
          next: "cfo_lunch_reply",
        },
      ],
    },
    cfo_lunch_reply: {
      id: "cfo_lunch_reply",
      speaker: "riya",
      text: [
        "Receivables up 14% while revenue is up 5.5%. Either we're growing faster than we bill, or collections are slipping. Either way, it's a question the board will ask.",
        "You may have the instincts for this after all. Eat your lunch before it gets cold.",
      ],
      choices: [{ id: "cfo_lunch_end", text: "Thanks for the time, Riya.", tone: "warm" }],
    },
    assignment_ch3: {
      id: "assignment_ch3",
      speaker: "riya",
      text: [
        "Meera wants a DCF on Lumen Systems before the deal committee meets.",
        "Use 12.5% WACC and 3.5% terminal growth. If your per-share value is wrong because you discounted the wrong year, don't show your face in my office.",
      ],
      choices: [
        {
          id: "assignment_ch3_accept",
          text: "I'll build it from the ground up.",
          tone: "professional",
          effects: [
            relFx("riya", { trust: 4, respect: 3 }),
            flagFx("dcf_assigned", true),
          ],
          next: "assignment_ch3_reply",
        },
        {
          id: "assignment_ch3_question",
          text: "Why 12.5%? Shouldn't we use our WACC?",
          tone: "professional",
          effects: [
            relFx("riya", { respect: 6, trust: 3 }),
            memFx("riya", "Challenged the WACC assumption with a good question.", "positive", 2),
            xpFx(25),
          ],
          next: "assignment_ch3_reply",
        },
      ],
    },
    assignment_ch3_reply: {
      id: "assignment_ch3_reply",
      speaker: "riya",
      text: [
        "Lumen is a software business with different risk than Meridian's balance sheet. Using our WACC would flatter the deal. 12.5% is the standalone discount rate the committee agreed.",
        "Meera is in the finance bay if you get stuck. Don't get stuck.",
      ],
      choices: [{ id: "assignment_ch3_end", text: "On it.", tone: "professional" }],
    },
    crisis_ch5: {
      id: "crisis_ch5",
      speaker: "riya",
      mood: "nervous",
      text: [
        "The market moved against us this morning. Every project that cleared a 14.5% hurdle an hour ago might be underwater.",
        "I need the stressed WACC on the whiteboard in the finance bay — 7.8% risk-free, beta 1.42, 7% ERP. Then take it to Arjun.",
      ],
      choices: [
        {
          id: "crisis_ch5_yes",
          text: "I'll recalculate it now.",
          tone: "professional",
          effects: [
            relFx("riya", { trust: 5 }),
            flagFx("crisis_wacc_assigned", true),
          ],
          next: "crisis_ch5_reply",
        },
        {
          id: "crisis_ch5_plan",
          text: "And if the new WACC kills half our pipeline?",
          tone: "professional",
          effects: [
            relFx("riya", { respect: 8, trust: 4 }),
            flagFx("crisis_wacc_assigned", true),
            xpFx(30),
          ],
          next: "crisis_ch5_plan_reply",
        },
      ],
    },
    crisis_ch5_plan_reply: {
      id: "crisis_ch5_plan_reply",
      speaker: "riya",
      text: [
        "Then we kill half our pipeline. That's what a hurdle rate is for — it stops you from pouring capital into yesterday's ideas.",
        "Good. You're thinking like a CFO. Now go and calculate.",
      ],
      choices: [{ id: "crisis_ch5_plan_end", text: "On my way.", tone: "professional" }],
    },
    crisis_ch5_reply: {
      id: "crisis_ch5_reply",
      speaker: "riya",
      text: ["Good. Use the finance whiteboard. Arjun is on the executive floor, and he hates waiting."],
      choices: [{ id: "crisis_ch5_end", text: "I'm on it.", tone: "professional" }],
    },
    promotion_ch7: {
      id: "promotion_ch7",
      speaker: "riya",
      text: [
        "Vikram is retiring at the end of the year. That leaves one Manager seat and two credible candidates: you and Kabir.",
        "I don't vote on likeability. I vote on who can present a quarter to a board without flinching. Show me.",
      ],
      choices: [
        {
          id: "promotion_riya_yes",
          text: "I'll present the Q3 review myself.",
          tone: "bold",
          effects: [relFx("riya", { respect: 5 }), flagFx("promotion_campaign", true)],
          next: "promotion_riya_reply",
        },
        {
          id: "promotion_riya_team",
          text: "Kabir and I could co-present. The numbers matter more than the rivalry.",
          tone: "professional",
          effects: [
            relFx("riya", { respect: 8, trust: 5 }),
            relFx("kabir", { friendship: 4, rivalry: -4 }),
            flagFx("promotion_cooperate", true),
            flagFx("promotion_campaign", true),
            memFx("riya", "Suggested a joint presentation with Kabir.", "positive", 2),
            xpFx(30),
          ],
          next: "promotion_riya_reply",
        },
      ],
    },
    promotion_riya_reply: {
      id: "promotion_riya_reply",
      speaker: "riya",
      text: [
        "Good. The boardroom screen on fourteen is booked from four o'clock. Don't read the slides — tell them what the numbers mean.",
      ],
      choices: [{ id: "promotion_riya_end", text: "Understood.", tone: "professional" }],
    },
    final_ch8: {
      id: "final_ch8",
      speaker: "riya",
      text: [
        "Sanjay will ask who signed off on the model. I'm willing to put my name next to yours.",
        "Don't make me regret it. Give him the number, the risk, and the reason — in that order.",
      ],
      effects: [relFx("riya", { trust: 6 }), flagFx("riya_backs_you", true)],
      choices: [{ id: "final_riya_end", text: "I won't let you down.", tone: "professional" }],
    },
  },
};

// ---------------------------------------------------------------------------
// KABIR SHAH — Competitive colleague
// ---------------------------------------------------------------------------
const kabirBase = makeBaseTree(
  "kabir",
  [
    "I've got two screens, a Bloomberg terminal, and a five-year plan. You've got... potential. It's adorable.",
    "Fine, I'll admit it: your model didn't catch fire. That's the nicest thing I've said all week.",
  ],
  [
    "I'm building the comps page for the Atlas deck. Twenty peers, adjusted EBITDA, clean as a whistle.",
    "Vikram thinks I'm reckless. I think he's scared. Somewhere in between is probably a promotion.",
  ],
  [
    "My father ran a small textile business in Surat. He lost it the year I turned eighteen. I decided I would never be the person who didn't see it coming.",
    "I don't actually hate you. I hate the version of me that finishes second. Anyway — don't tell anyone I said that.",
  ],
  { minFriendship: 45 }
);

export const KABIR_TREE: DialogueTree = {
  ...kabirBase,
  nodes: {
    ...kabirBase.nodes,
    rivalry_ch2: {
      id: "rivalry_ch2",
      speaker: "kabir",
      text: [
        "So. The new hire has survived week one. Congratulations — the training wheels come off now.",
        "Here's the thing nobody will tell you: Vikram is looking for a favourite, and Riya is looking for an ally. You should decide who you're going to be.",
      ],
      choices: [
        {
          id: "ally_kabir",
          text: "I'd rather have you in my corner than against me.",
          tone: "warm",
          effects: [
            decisionFx("ch2_ally", "kabir"),
            relFx("kabir", { friendship: 10, trust: 8, rivalry: -12 }),
            relFx("ananya", { friendship: -2 }),
            memFx("kabir", "Chose to ally with you early on.", "positive", 3),
            flagFx("ally_kabir", true),
            xpFx(35),
          ],
          next: "rivalry_kabir_yes",
        },
        {
          id: "ally_ananya",
          text: "I'll take my chances with people who tell me the truth.",
          tone: "professional",
          effects: [
            decisionFx("ch2_ally", "ananya"),
            relFx("kabir", { rivalry: 10, respect: 4 }),
            relFx("ananya", { friendship: 8, trust: 8 }),
            memFx("kabir", "Sided with Ananya instead of you.", "negative", 2),
            flagFx("ally_ananya", true),
            xpFx(35),
          ],
          next: "rivalry_ananya",
        },
        {
          id: "ally_neutral",
          text: "I'm here to do the work. You can keep the politics.",
          tone: "bold",
          effects: [
            decisionFx("ch2_ally", "neutral"),
            relFx("kabir", { respect: 6, rivalry: 4 }),
            relFx("vikram", { respect: 4 }),
            memFx("kabir", "Declared yourself above office politics.", "neutral", 2),
            flagFx("ally_neutral", true),
            xpFx(30),
          ],
          next: "rivalry_neutral",
        },
      ],
    },
    rivalry_kabir_yes: {
      id: "rivalry_kabir_yes",
      speaker: "kabir",
      text: [
        "Huh. Most people say that and don't mean it. I'll hold you to it.",
        "Word of advice: Ananya is lovely, but HR can't protect you in a room where money is decided. Remember that.",
      ],
      choices: [{ id: "rivalry_kabir_end", text: "I'll remember.", tone: "professional" }],
    },
    rivalry_ananya: {
      id: "rivalry_ananya",
      speaker: "kabir",
      mood: "smug",
      text: [
        "Ananya. Of course. She's kind, she's connected, and she's not in the P&L.",
        "Fine. May the best analyst win. I mean that in the least sincere way possible.",
      ],
      choices: [{ id: "rivalry_ananya_end", text: "May the best analyst win.", tone: "bold" }],
    },
    rivalry_neutral: {
      id: "rivalry_neutral",
      speaker: "kabir",
      text: [
        "The work. Cute. The work doesn't get promoted, my friend. People do.",
        "But fine. I'll enjoy beating you on the merits, too.",
      ],
      choices: [{ id: "rivalry_neutral_end", text: "We'll see.", tone: "bold" }],
    },
    sabotage_ch4: {
      id: "sabotage_ch4",
      speaker: "kabir",
      mood: "nervous",
      text: [
        "Before you say anything — yes, I saw Karan's people copying files from the Atlas folder. I assumed it was a routine security review.",
        "If you're going to blame someone, blame the man who gave the order. But if you need a witness, I'll be one.",
      ],
      choices: [
        {
          id: "sabotage_trust",
          text: "I believe you. Help me document it properly.",
          tone: "warm",
          effects: [
            relFx("kabir", { trust: 12, friendship: 8, rivalry: -10 }),
            memFx("kabir", "Trusted you enough to become a witness against Karan.", "positive", 3),
            flagFx("kabir_witness", true),
            xpFx(40),
          ],
          next: "sabotage_reply",
        },
        {
          id: "sabotage_pressure",
          text: "You expect me to believe you had nothing to do with it?",
          tone: "bold",
          effects: [
            relFx("kabir", { trust: -8, rivalry: 10 }),
            memFx("kabir", "Accused you of involvement in the leak.", "negative", 3),
            flagFx("kabir_hostile", true),
            xpFx(20),
          ],
          next: "sabotage_reply",
        },
      ],
    },
    sabotage_reply: {
      id: "sabotage_reply",
      speaker: "kabir",
      text: [
        "Whatever you decide, do it before Friday. Karan is presenting his version to the board first, and his version is very flattering to Karan.",
      ],
      choices: [{ id: "sabotage_end", text: "I'll handle it.", tone: "professional" }],
    },
    promotion_ch7: {
      id: "promotion_ch7",
      speaker: "kabir",
      text: [
        "So it comes down to this. One seat, two of us, and a board that loves a show.",
        "I'll make you a deal: we compete on the numbers, not on sabotage. Or we co-present and make both of us look indispensable. Your call.",
      ],
      choices: [
        {
          id: "promotion_collab",
          text: "Let's co-present. Two strong analysts are harder to ignore than one.",
          tone: "professional",
          effects: [
            decisionFx("ch7_style", "collaborate"),
            relFx("kabir", { friendship: 10, trust: 10, rivalry: -12 }),
            memFx("kabir", "Agreed to a joint promotion presentation.", "positive", 3),
            flagFx("promotion_collab", true),
            xpFx(40),
          ],
          next: "promotion_collab_reply",
        },
        {
          id: "promotion_compete",
          text: "May the best analyst win. No hard feelings.",
          tone: "bold",
          effects: [
            decisionFx("ch7_style", "compete"),
            relFx("kabir", { rivalry: 10, respect: 6 }),
            memFx("kabir", "Chose to compete head-to-head for promotion.", "neutral", 2),
            flagFx("promotion_compete", true),
            xpFx(35),
          ],
          next: "promotion_compete_reply",
        },
        {
          id: "promotion_step_aside",
          text: "The firm needs the best person in the seat. Convince me it isn't you.",
          tone: "professional",
          effects: [
            decisionFx("ch7_style", "merit"),
            relFx("kabir", { respect: 10, trust: 6 }),
            memFx("kabir", "Put the firm's interest above the rivalry.", "positive", 2),
            flagFx("promotion_merit", true),
            xpFx(35),
          ],
          next: "promotion_compete_reply",
        },
      ],
    },
    promotion_collab_reply: {
      id: "promotion_collab_reply",
      speaker: "kabir",
      text: [
        "You're either the most secure analyst in this building or the most naive. Let's find out together.",
        "I'll take the revenue and margin story. You take capital allocation and the outlook. Try to keep up.",
      ],
      choices: [{ id: "promotion_collab_end", text: "Deal.", tone: "professional" }],
    },
    promotion_compete_reply: {
      id: "promotion_compete_reply",
      speaker: "kabir",
      text: [
        "Good. I'd have been disappointed if you'd rolled over.",
        "The boardroom at four. Bring your best number — and don't blink.",
      ],
      choices: [{ id: "promotion_compete_end", text: "Wouldn't dream of it.", tone: "bold" }],
    },
    final_ch8: {
      id: "final_ch8",
      speaker: "kabir",
      text: [
        "I never thought I'd say this, but the floor is better with you on it.",
        "If they give you the seat, I'll still be here. Someone has to keep you honest.",
      ],
      effects: [relFx("kabir", { friendship: 4, trust: 4 })],
      choices: [{ id: "final_kabir_end", text: "I'm counting on it.", tone: "warm" }],
    },
  },
};

// ---------------------------------------------------------------------------
// ANANYA DESAI — HR associate and friend
// ---------------------------------------------------------------------------
const ananyaBase = makeBaseTree(
  "ananya",
  [
    "I have a theory that every company has one person who actually reads the policy manual. It's me. I'm that person.",
    "You look like you slept. Was it the good sleep or the 'I remembered something at 3 a.m.' sleep?",
  ],
  [
    "I'm drafting a new mobility policy. It's mostly a fight with Finance about whether people are allowed to be happy at work.",
    "Performance reviews are next month. Bring evidence, not adjectives. I'll help you phrase it.",
  ],
  [
    "I grew up in a family of teachers. I was supposed to be the one who made it in a bank. Some days I think they still don't believe HR counts.",
    "You're the first person here who asks how I am and waits for the actual answer. It's a low bar, and you cleared it.",
  ],
  { minFriendship: 42 }
);

export const ANANYA_TREE: DialogueTree = {
  ...ananyaBase,
  nodes: {
    ...ananyaBase.nodes,
    first_day_ch1: {
      id: "first_day_ch1",
      speaker: "ananya",
      mood: "happy",
      text: [
        "Welcome to Meridian Capital! Your badge is printed, your desk is on fourteen, and your manager is... an acquired taste.",
        "Before I sign you in, let's make today less terrifying: contract, sign-in, elevator. I'll be right here if anything explodes.",
      ],
      choices: [
        {
          id: "first_day_warm",
          text: "Thanks, Ananya. I'm glad you're the first person I met here.",
          tone: "warm",
          effects: [
            relFx("ananya", { friendship: 8, trust: 5 }),
            memFx("ananya", "Your first friendly conversation at Meridian.", "positive", 2),
            xpFx(20),
          ],
          next: "first_day_reply",
        },
        {
          id: "first_day_pro",
          text: "Ready. What's the first thing I need to sign?",
          tone: "professional",
          effects: [relFx("ananya", { respect: 4, trust: 2 }), xpFx(15)],
          next: "first_day_reply",
        },
        {
          id: "first_day_joke",
          text: "An acquired taste? Should I be worried?",
          tone: "sarcastic",
          effects: [relFx("ananya", { friendship: 5 }), xpFx(15)],
          next: "first_day_reply",
        },
      ],
    },
    first_day_reply: {
      id: "first_day_reply",
      speaker: "ananya",
      text: [
        "Vikram Malhotra. He's tough, he's territorial, and he is weirdly protective of people who do their homework. So do your homework.",
        "Use the visitor terminal right here to sign in, then head up to the fourteenth floor. Good luck — I mean it.",
      ],
      choices: [{ id: "first_day_end", text: "See you around, Ananya.", tone: "warm" }],
    },
    politics_ch2: {
      id: "politics_ch2",
      speaker: "ananya",
      mood: "thoughtful",
      text: [
        "So Kabir has already given you the speech about picking sides. He gave me the same one when I joined.",
        "You don't have to choose between being kind and being ambitious, you know. The people who tell you that are usually selling something.",
      ],
      choices: [
        {
          id: "politics_ananya",
          text: "I'd rather be someone people can trust than someone who wins every room.",
          tone: "warm",
          effects: [
            relFx("ananya", { friendship: 6, trust: 6 }),
            memFx("ananya", "Said you value trust over winning rooms.", "positive", 2),
            xpFx(20),
          ],
          next: "politics_reply",
        },
        {
          id: "politics_career",
          text: "I'm here to build a career. Trust matters, but so does results.",
          tone: "professional",
          effects: [relFx("ananya", { respect: 4 }), xpFx(15)],
          next: "politics_reply",
        },
      ],
    },
    politics_reply: {
      id: "politics_reply",
      speaker: "ananya",
      text: [
        "Good answer. Now let's see if you still mean it in six months.",
        "I'm glad you're here. This place is easier to survive with a friend who isn't pretending.",
      ],
      effects: [relFx("ananya", { friendship: 3, trust: 3 })],
      choices: [{ id: "politics_end", text: "Same here, Ananya.", tone: "warm" }],
    },
    rumor_ch2: {
      id: "rumor_ch2",
      speaker: "ananya",
      mood: "thoughtful",
      text: [
        "Something is going on. Sneha's comms team is drafting a statement about 'organisational changes' and nobody in HR has seen it.",
        "Rumours spread faster than facts in this place. Talk to Sneha, Priya and Rahul — find out what's true before it becomes policy.",
      ],
      choices: [
        {
          id: "rumor_accept",
          text: "I'll find out what's actually happening.",
          tone: "professional",
          effects: [relFx("ananya", { trust: 6, friendship: 4 }), flagFx("rumor_started", true), xpFx(25)],
          next: "rumor_reply",
        },
        {
          id: "rumor_ask",
          text: "Why me? I've been here five minutes.",
          tone: "neutral",
          effects: [relFx("ananya", { friendship: 3 }), flagFx("rumor_started", true)],
          next: "rumor_reply",
        },
      ],
    },
    rumor_reply: {
      id: "rumor_reply",
      speaker: "ananya",
      text: [
        "Because you're new enough that people underestimate you, and decent enough that you'll actually tell me the truth.",
        "When you know what's going on, come back. We'll decide what to do with it together.",
      ],
      choices: [{ id: "rumor_end", text: "I'll come back with answers.", tone: "professional" }],
    },
    rumor_decide: {
      id: "rumor_decide",
      speaker: "ananya",
      text: [
        "So that's the truth: a 10% support-team reduction is being dressed up as 'role evolution'. The people affected haven't been told.",
        "What do we do with it? I can take it to the employee council, or we can take it to the press, or we can stay quiet and keep our jobs.",
      ],
      choices: [
        {
          id: "rumor_publish",
          text: "Tell the employee council. People deserve time to prepare.",
          tone: "professional",
          effects: [
            decisionFx("ch2_rumor", "employee_council"),
            relFx("ananya", { trust: 12, friendship: 8, respect: 6 }),
            relFx("arjun", { rivalry: 6, trust: -2 }),
            relFx("sneha", { rivalry: 6 }),
            memFx("ananya", "Backed the employee council on the layoff rumour.", "positive", 3),
            flagFx("rumor_truth", true),
            xpFx(60),
          ],
          next: "rumor_publish_reply",
        },
        {
          id: "rumor_bury",
          text: "Stay quiet for now. The timing could hurt people more.",
          tone: "neutral",
          effects: [
            decisionFx("ch2_rumor", "buried"),
            relFx("ananya", { trust: 2, friendship: -3 }),
            relFx("sneha", { trust: 6 }),
            memFx("ananya", "Chose to keep the layoff rumour quiet.", "neutral", 2),
            flagFx("rumor_contained", true),
            xpFx(35),
          ],
          next: "rumor_bury_reply",
        },
        {
          id: "rumor_verify",
          text: "Let's verify the numbers first — and then decide together.",
          tone: "professional",
          effects: [
            decisionFx("ch2_rumor", "verified"),
            relFx("ananya", { trust: 8, respect: 6 }),
            relFx("priya", { respect: 5 }),
            flagFx("rumor_verified", true),
            xpFx(45),
          ],
          next: "rumor_bury_reply",
        },
      ],
    },
    rumor_publish_reply: {
      id: "rumor_publish_reply",
      speaker: "ananya",
      text: [
        "You know that could cost us both something. I also know it's the right call.",
        "I'll convene the council this week. Whatever happens, I've got your back.",
      ],
      choices: [{ id: "rumor_publish_end", text: "We do the right thing together.", tone: "warm" }],
    },
    rumor_bury_reply: {
      id: "rumor_bury_reply",
      speaker: "ananya",
      text: [
        "Hm. Quiet is comfortable. I just hope comfortable doesn't become a habit.",
        "I'll keep my ear to the ground. Tell me if you hear anything else — I mean that.",
      ],
      choices: [{ id: "rumor_bury_end", text: "I will.", tone: "professional" }],
    },
    loyalty_ch5: {
      id: "loyalty_ch5",
      speaker: "ananya",
      mood: "sad",
      text: [
        "I need your advice, and I need you to be honest even if it makes me look bad.",
        "A junior analyst filed a complaint about Karan's desk — pressure to move a valuation date. Legal wants me to 'resolve it quietly'. What would you do?",
      ],
      choices: [
        {
          id: "loyalty_protect",
          text: "Protect the analyst. Escalate it properly, even if it costs us.",
          tone: "bold",
          effects: [
            decisionFx("ch5_ananya", "protect"),
            relFx("ananya", { trust: 14, friendship: 10, respect: 8 }),
            relFx("karan", { rivalry: 12 }),
            flagFx("ananya_protected", true),
            memFx("ananya", "Told you to protect the junior analyst.", "positive", 4),
            xpFx(60),
          ],
          next: "loyalty_protect_reply",
        },
        {
          id: "loyalty_escalate",
          text: "Escalate it to Arjun and Riya together. Make it impossible to bury.",
          tone: "professional",
          effects: [
            decisionFx("ch5_ananya", "escalate"),
            relFx("ananya", { trust: 10, respect: 8 }),
            relFx("arjun", { respect: 6 }),
            flagFx("ananya_escalated", true),
            memFx("ananya", "Advised escalating the complaint to the top.", "positive", 3),
            xpFx(55),
          ],
          next: "loyalty_protect_reply",
        },
        {
          id: "loyalty_firm",
          text: "Keep it quiet until the Atlas deal closes. Then revisit it.",
          tone: "neutral",
          effects: [
            decisionFx("ch5_ananya", "firm_first"),
            relFx("ananya", { friendship: -10, trust: -8 }),
            relFx("karan", { trust: 6 }),
            flagFx("ananya_firm_first", true),
            memFx("ananya", "Told you to bury the complaint for the deal.", "negative", 4),
            xpFx(30),
          ],
          next: "loyalty_firm_reply",
        },
      ],
    },
    loyalty_protect_reply: {
      id: "loyalty_protect_reply",
      speaker: "ananya",
      text: [
        "Thank you. I think I knew the answer, I just needed someone to say it out loud.",
        "If this gets messy — and it will — remember you told me to do the right thing.",
      ],
      choices: [{ id: "loyalty_protect_end", text: "I'll remember.", tone: "warm" }],
    },
    loyalty_firm_reply: {
      id: "loyalty_firm_reply",
      speaker: "ananya",
      mood: "sad",
      text: [
        "Right. The deal first. That's what I was afraid you'd say.",
        "I'll handle it. But I need some distance for a while.",
      ],
      choices: [{ id: "loyalty_firm_end", text: "I understand.", tone: "neutral" }],
    },
    final_ch8: {
      id: "final_ch8",
      speaker: "ananya",
      text: [
        "Whatever happens in that boardroom today, I want you to know: you're not the person who walked in here on day one. That's a compliment.",
        "Go get it. Then come find me — the good coffee is on me.",
      ],
      effects: [relFx("ananya", { friendship: 6, trust: 4 })],
      choices: [{ id: "final_ananya_end", text: "Save me a seat.", tone: "warm" }],
    },
  },
};

// ---------------------------------------------------------------------------
// VIKRAM MALHOTRA — Difficult manager
// ---------------------------------------------------------------------------
const vikramBase = makeBaseTree(
  "vikram",
  [
    "In 2009 I watched a managing director cry in a stairwell. He was right about the market. He was wrong about people. Both matter.",
    "You're less irritating than the last analyst I had. That's not a compliment, it's a data point.",
  ],
  [
    "I'm cleaning up the department's forecasting templates. Half of them were built by people who left in 2016 and didn't document anything.",
    "The board sees a deck. I see ten years of assumptions that nobody has challenged. My job is to make sure the deck doesn't lie.",
  ],
  [
    "I've been passed over for promotion three times. Each time I told myself it was politics. Twice, it was.",
    "The third time, it was because I was brilliant and unbearable. Nobody could tell me anything. I'm telling you before it happens to you.",
  ],
  { minTrust: 36 }
);

export const VIKRAM_TREE: DialogueTree = {
  ...vikramBase,
  nodes: {
    ...vikramBase.nodes,
    first_day_ch1: {
      id: "first_day_ch1",
      speaker: "vikram",
      mood: "neutral",
      text: [
        "So HR sent you up. Good. Let's establish the rules: I don't care where you studied, who you know, or how you take your coffee.",
        "I care whether the numbers in your work can be defended in a room full of people who want to find mistakes. Sit at the desk next to Kabir's. You'll learn quickly.",
        "Your first task is the Q3 pack: margins, liquidity, leverage, returns. I want it by the meeting this evening.",
      ],
      choices: [
        {
          id: "vikram_confident",
          text: "I'll have the analysis on your desk before the meeting.",
          tone: "bold",
          effects: [
            relFx("vikram", { respect: 6, trust: 2 }),
            memFx("vikram", "Accepted the first assignment with confidence.", "positive", 2),
            xpFx(20),
          ],
          next: "first_day_reply",
        },
        {
          id: "vikram_humble",
          text: "I'll take it step by step and check my work twice.",
          tone: "professional",
          effects: [
            relFx("vikram", { trust: 6, respect: 2 }),
            memFx("vikram", "Took the assignment seriously and carefully.", "positive", 2),
            xpFx(20),
          ],
          next: "first_day_reply",
        },
        {
          id: "vikram_question",
          text: "Which ratios matter most to you in the review?",
          tone: "professional",
          effects: [
            relFx("vikram", { trust: 5, respect: 5 }),
            memFx("vikram", "Asked the right question on day one.", "positive", 2),
            xpFx(25),
          ],
          next: "first_day_reply",
        },
      ],
    },
    first_day_reply: {
      id: "first_day_reply",
      speaker: "vikram",
      text: [
        "Use your workstation. The pack is on the shared drive. And do not confuse a good quarter with a good company.",
        "One more thing — Priya Nair in the finance bay built the original template. If she offers a correction, take it. If she rolls her eyes, fix it before she tells me.",
      ],
      choices: [{ id: "first_day_end", text: "I'll get started.", tone: "professional" }],
    },
    review_ch1: {
      id: "review_ch1",
      speaker: "vikram",
      text: [
        "I've read your analysis. The margins are right. The commentary is... present.",
        "Before the six o'clock review, tell me: what would you tell the board is the one risk in this quarter?",
      ],
      choices: [
        {
          id: "review_own",
          text: "Receivables are growing faster than revenue. Collections deserve scrutiny.",
          tone: "professional",
          effects: [
            relFx("vikram", { trust: 10, respect: 10 }),
            memFx("vikram", "Identified the receivables risk in the Q3 review.", "positive", 3),
            flagFx("review_receivables", true),
            xpFx(45),
          ],
          next: "review_reply",
        },
        {
          id: "review_safe",
          text: "The numbers are strong across the board. The risk is execution next quarter.",
          tone: "neutral",
          effects: [
            relFx("vikram", { trust: 3, respect: 2 }),
            memFx("vikram", "Gave a textbook answer in the review.", "neutral", 1),
            xpFx(20),
          ],
          next: "review_reply",
        },
        {
          id: "review_blame",
          text: "The template was confusing. Priya's notes were incomplete.",
          tone: "bold",
          effects: [
            relFx("vikram", { trust: -6, respect: -4, rivalry: 6 }),
            relFx("priya", { rivalry: 12, friendship: -8 }),
            memFx("vikram", "Blamed the template instead of owning the analysis.", "negative", 2),
            xpFx(10),
          ],
          next: "review_blame_reply",
        },
      ],
    },
    review_reply: {
      id: "review_reply",
      speaker: "vikram",
      text: [
        "Good. That's the sentence I'll repeat to the board, with your name attached.",
        "Not bad for day one. Don't let it go to your head.",
      ],
      choices: [{ id: "review_end", text: "Thank you, Vikram.", tone: "professional" }],
    },
    review_blame_reply: {
      id: "review_blame_reply",
      speaker: "vikram",
      mood: "angry",
      text: [
        "A template can't be confusing to someone who reads it. Priya's notes are the most thorough thing in this department.",
        "You can correct a mistake. You can't correct a habit of blaming other people. Fix that.",
      ],
      choices: [{ id: "review_blame_end", text: "You're right. I'll rework it.", tone: "neutral" }],
    },
    six_pm_ch1: {
      id: "six_pm_ch1",
      speaker: "vikram",
      text: [
        "Six o'clock. Meeting room. Riya is on her way up, which means this is not just a department review anymore.",
        "One slide, one message. What does the room need to hear about Q3?",
      ],
      choices: [
        {
          id: "sixpm_receivables",
          text: "The quarter is strong, but receivables are growing faster than revenue. Collections are the risk worth watching.",
          tone: "professional",
          effects: [
            decisionFx("ch1_review", "receivables"),
            relFx("vikram", { trust: 12, respect: 10 }),
            relFx("riya", { respect: 8, trust: 4 }),
            memFx("vikram", "Presented the receivables risk to the department.", "positive", 4),
            flagFx("ch1_strong_review", true),
            xpFx(70),
          ],
          next: "six_pm_reply",
        },
        {
          id: "sixpm_headline",
          text: "Revenue is up, margins are up, debt is down. The quarter is a clear win.",
          tone: "neutral",
          effects: [
            decisionFx("ch1_review", "headline"),
            relFx("vikram", { trust: 4, respect: 2 }),
            relFx("riya", { respect: -2 }),
            memFx("vikram", "Gave a safe headline summary at the six o'clock review.", "neutral", 2),
            xpFx(30),
          ],
          next: "six_pm_reply",
        },
        {
          id: "sixpm_team",
          text: "The numbers are strong. The question is whether operations can keep up with the growth.",
          tone: "professional",
          effects: [
            decisionFx("ch1_review", "operations"),
            relFx("vikram", { trust: 7, respect: 5 }),
            relFx("riya", { respect: 4 }),
            xpFx(40),
          ],
          next: "six_pm_reply",
        },
      ],
    },
    six_pm_reply: {
      id: "six_pm_reply",
      speaker: "vikram",
      text: [
        "Hm. You didn't embarrass the department. That's the highest praise I give on a first day.",
        "Get out of here before I find you something else to do. Tomorrow is a different fight.",
      ],
      choices: [{ id: "sixpm_end", text: "Good night, Vikram.", tone: "professional" }],
    },
    promotion_ch7: {
      id: "promotion_ch7",
      speaker: "vikram",
      text: [
        "I'm retiring at the end of the year. Don't make a speech — I've already heard the one where I'm irreplaceable.",
        "There's one manager seat. You and Kabir. I've watched you both for months and I still don't know which one of you wants it for the right reason.",
      ],
      choices: [
        {
          id: "vikram_reason_team",
          text: "I want it so the people around me don't have to guess what good looks like.",
          tone: "professional",
          effects: [
            relFx("vikram", { trust: 12, respect: 10 }),
            memFx("vikram", "Gave the right reason for wanting the promotion.", "positive", 4),
            flagFx("vikram_backs_you", true),
            xpFx(60),
          ],
          next: "promotion_reply",
        },
        {
          id: "vikram_reason_ambition",
          text: "I want it because I'm the best person for it, and I intend to prove it.",
          tone: "bold",
          effects: [
            relFx("vikram", { respect: 8, trust: 4 }),
            memFx("vikram", "Gave a bluntly ambitious answer.", "neutral", 2),
            xpFx(45),
          ],
          next: "promotion_reply",
        },
        {
          id: "vikram_reason_ask",
          text: "Tell me honestly — what's holding me back?",
          tone: "empathetic",
          effects: [
            relFx("vikram", { trust: 10, respect: 6 }),
            memFx("vikram", "Asked for honest feedback on the promotion.", "positive", 3),
            flagFx("vikram_feedback", true),
            xpFx(50),
          ],
          next: "promotion_feedback_reply",
        },
      ],
    },
    promotion_feedback_reply: {
      id: "promotion_feedback_reply",
      speaker: "vikram",
      text: [
        "You want people to like you. That's not a flaw — until it is. A manager gets paid to be disliked for the right decision.",
        "Present the Q3 review in the boardroom. If you can tell them the bad news before they ask for it, the seat is yours to lose.",
      ],
      choices: [{ id: "promotion_feedback_end", text: "That's worth more than the promotion.", tone: "professional" }],
    },
    promotion_reply: {
      id: "promotion_reply",
      speaker: "vikram",
      text: [
        "Hm. The boardroom is booked at four. Riya will be there. Sanjay will be watching. Don't present the numbers — present the judgement.",
        "And if you win, don't forget who trained you. If you lose, don't let it make you bitter. I know that one firsthand.",
      ],
      choices: [{ id: "promotion_reply_end", text: "I'll be ready.", tone: "professional" }],
    },
    final_ch8: {
      id: "final_ch8",
      speaker: "vikram",
      text: [
        "I'm leaving at the end of the month. The department will be in someone else's hands.",
        "I've made my recommendation to the board. That's all I'll say. The rest is yours to earn.",
      ],
      effects: [relFx("vikram", { trust: 6 })],
      choices: [{ id: "final_vikram_end", text: "Thank you, Vikram. For all of it.", tone: "warm" }],
    },
  },
};

export const CAST1_TREES: DialogueTree[] = [ARJUN_TREE, RIYA_TREE, KABIR_TREE, ANANYA_TREE, VIKRAM_TREE];
