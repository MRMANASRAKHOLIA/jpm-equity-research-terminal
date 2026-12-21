import type { MissionDef } from "@/game/types";

export const MISSIONS: MissionDef[] = [
  // ======================================================================
  // CHAPTER 1 — THE FIRST DAY
  // ======================================================================
  {
    id: "first_day",
    chapter: 1,
    title: "Welcome to Meridian",
    type: "main",
    giver: "ananya",
    acceptedDialogue: "first_day_ch1",
    location: "Meridian Capital · Lobby",
    brief:
      "Your first morning at Meridian Capital. Get signed in, take the elevator to Corporate Finance, and introduce yourself to your new manager.",
    description:
      "Ananya Desai at reception has your badge and a warning about Vikram Malhotra. Sign in at the visitor terminal, head up to the 14th floor, and find your manager before he finds you.",
    objectives: [
      { id: "talk_ananya", type: "talk", targetId: "ananya", text: "Talk to Ananya Desai at reception", scene: "hq_lobby", position: [0, 0, -2.6] },
      { id: "sign_in", type: "interact", targetId: "lobby_signin", text: "Sign in at the visitor terminal", scene: "hq_lobby", position: [2.8, 0, -4.4] },
      { id: "go_office", type: "goto", text: "Take the elevator to Floor 14 — Corporate Finance", scene: "hq_office", position: [-20, 0, 0], radius: 4, hint: "Use the Executive Elevator in the lobby" },
      { id: "meet_vikram", type: "talk", targetId: "vikram", dialogue: "first_day_ch1", text: "Find Vikram Malhotra, Head of Corporate Finance", scene: "hq_office" },
      { id: "grab_coffee", type: "interact", targetId: "office_coffee", text: "Optional: grab a coffee before the grilling", optional: true, scene: "hq_office" },
    ],
    rewards: {
      money: 5000,
      xp: 150,
      reputation: 3,
      items: ["doc_contract"],
      relationships: { ananya: { friendship: 4, trust: 3 }, vikram: { trust: 2 } },
    },
    completionText:
      "Badge signed, floor found, manager met. You are officially an analyst at Meridian Capital — and Vikram already has your first assignment.",
  },
  {
    id: "desk_life",
    chapter: 1,
    title: "The Desk",
    type: "main",
    giver: "vikram",
    location: "Floor 14 · Corporate Finance",
    brief:
      "Claim your workstation and meet the colleague whose desk is right next to yours: Kabir Shah, ambitious, sharp, and already sizing you up.",
    description:
      "Log in at your workstation to see the Q3 pack, then introduce yourself to Kabir. He is either your future ally or your future problem.",
    objectives: [
      { id: "login", type: "interact", targetId: "office_computer", text: "Log in at your workstation", scene: "hq_office", position: [-6, 0, -4.6] },
      { id: "meet_kabir", type: "talk", targetId: "kabir", text: "Introduce yourself to Kabir Shah", scene: "hq_office" },
      { id: "office_coffee", type: "interact", targetId: "office_coffee", text: "Optional: learn where the coffee machine lives", optional: true, scene: "hq_office" },
    ],
    rewards: { money: 3000, xp: 120, reputation: 2, relationships: { kabir: { friendship: 2, rivalry: 2 } } },
    requires: ["first_day"],
    completionText:
      "Your workstation is live. Kabir has already read your file — and he wants you to know he read it faster.",
  },
  {
    id: "numbers_dont_lie",
    chapter: 1,
    title: "Numbers Don't Lie",
    type: "main",
    giver: "priya",
    location: "Floor 14 · Finance Bay",
    brief:
      "Complete the Q3 financial statement analysis: margins, liquidity, leverage and returns. Priya Nair will check your work; Vikram will test your judgement.",
    description:
      "Work through the Q3 pack on your workstation. When the numbers are done, walk Vikram through what they actually mean before the 6 o'clock review.",
    objectives: [
      { id: "talk_priya", type: "talk", targetId: "priya", text: "Ask Priya Nair for a steer on the Q3 pack", scene: "hq_office" },
      { id: "fs_task", type: "finance", targetId: "fs_q3", text: "Complete the Q3 analysis on your workstation", scene: "hq_office", position: [-6, 0, -4.6], hint: "Interact with your workstation" },
      { id: "print", type: "interact", targetId: "office_printer", text: "Optional: print a hard copy for the file", optional: true, scene: "hq_office" },
      { id: "review_vikram", type: "talk", targetId: "vikram", dialogue: "review_ch1", text: "Walk Vikram through your findings", scene: "hq_office" },
    ],
    rewards: {
      money: 12000,
      xp: 260,
      reputation: 4,
      items: ["doc_q3"],
      relationships: { priya: { respect: 5, trust: 4 }, vikram: { trust: 5, respect: 4 } },
    },
    requires: ["desk_life"],
    completionText:
      "Margins analysed, liquidity checked, leverage measured, returns calculated. For the first time today, you sounded like you belonged here.",
  },
  {
    id: "coffee_politics",
    chapter: 1,
    title: "Coffee & Politics",
    type: "side",
    giver: "ananya",
    location: "Brew & Ledger",
    brief: "Ananya owes you a proper coffee after surviving day one. Meet her at Brew & Ledger and pick her brain about the firm.",
    description: "Take a break from the spreadsheets. A coffee at Brew & Ledger with Ananya is the best intel money can buy.",
    objectives: [
      { id: "talk_ananya", type: "talk", targetId: "ananya", text: "Take Ananya up on her coffee offer" },
      { id: "go_cafe", type: "goto", text: "Head to Brew & Ledger in the district", scene: "cafe", position: [0, 0, 3], radius: 3 },
      { id: "order", type: "interact", targetId: "cafe_order", text: "Order at the counter", scene: "cafe" },
    ],
    rewards: {
      money: 2500,
      xp: 90,
      relationships: { ananya: { friendship: 6, trust: 4 }, rahul: { friendship: 2 } },
    },
    requires: ["first_day"],
    completionText: "Good coffee, better intel. Ananya knows where every body is buried — and who buried it.",
  },
  {
    id: "six_pm_review",
    chapter: 1,
    title: "The 6 O'Clock Review",
    type: "main",
    giver: "vikram",
    location: "Floor 14 · Meeting Room",
    brief:
      "The department meets at six. Riya Kapoor, the CFO, is coming up from the executive floor. One slide, one message — make it count.",
    description:
      "Join the review in the meeting room on Floor 14. Present your quarter to Vikram and survive your first room with the CFO listening.",
    objectives: [
      { id: "goto_meeting", type: "goto", text: "Join the 6 p.m. review in the meeting room", scene: "hq_office", position: [0, 0, -9.2], radius: 2.8 },
      { id: "present", type: "talk", targetId: "vikram", dialogue: "six_pm_ch1", text: "Deliver your Q3 message to Vikram and Riya" },
    ],
    rewards: {
      money: 15000,
      xp: 300,
      reputation: 6,
      relationships: { vikram: { trust: 5, respect: 4 }, riya: { respect: 4 } },
    },
    requires: ["numbers_dont_lie"],
    completionText:
      "You survived the room. Vikram didn't say 'good job' — which, from Vikram, is practically a standing ovation. Chapter 1 complete.",
  },

  // ======================================================================
  // CHAPTER 2 — SURVIVING THE OFFICE
  // ======================================================================
  {
    id: "office_politics",
    chapter: 2,
    title: "Office Politics",
    type: "main",
    giver: "kabir",
    location: "Floor 14 · Corporate Finance",
    brief:
      "Kabir wants to know whose side you're on. Ananya wants to know whether you still remember how to be a person. Choose carefully — the floor is watching.",
    description:
      "Hear Kabir out, then talk to Ananya. Your answer starts building a reputation that will follow you through the promotion battle.",
    objectives: [
      { id: "talk_kabir", type: "talk", targetId: "kabir", dialogue: "rivalry_ch2", text: "Hear Kabir Shah out" },
      { id: "talk_ananya", type: "talk", targetId: "ananya", dialogue: "politics_ch2", text: "Talk to Ananya Desai about the office politics" },
    ],
    rewards: {
      money: 8000,
      xp: 220,
      reputation: 4,
      relationships: { kabir: { trust: 3 }, ananya: { friendship: 3 } },
    },
    requires: ["six_pm_review"],
    decisions: ["ch2_ally"],
    completionText:
      "You've picked a lane — or refused to. Either way, nobody on Floor 14 thinks you're just the new hire anymore.",
  },
  {
    id: "rumor_mill",
    chapter: 2,
    title: "The Rumor Mill",
    type: "main",
    giver: "ananya",
    location: "Meridian Capital · Floor 14 & Lobby",
    brief:
      "Something is going on: a 'role evolution' memo nobody in HR has seen. Talk to Sneha, Priya and Dev, find out what's true, then decide what to do with it.",
    description:
      "Rumours spread faster than facts. Gather the truth from comms, finance and tech, then bring it back to Ananya and make a call.",
    objectives: [
      { id: "talk_sneha", type: "talk", targetId: "sneha", dialogue: "rumor_talk", text: "Ask Sneha Rao about the memo" },
      { id: "talk_priya", type: "talk", targetId: "priya", dialogue: "rumor_talk", text: "Ask Priya Nair what the numbers say" },
      { id: "talk_dev", type: "talk", targetId: "dev", dialogue: "rumor_talk", text: "Optional: ask Dev Patel about the systems", optional: true },
      { id: "talk_rahul", type: "talk", targetId: "rahul", text: "Optional: get Rahul Sethi's read on the mood", optional: true },
      { id: "talk_ananya", type: "talk", targetId: "ananya", dialogue: "rumor_decide", text: "Bring the truth back to Ananya and decide what to do" },
    ],
    rewards: {
      money: 10000,
      xp: 280,
      reputation: 5,
      relationships: { ananya: { trust: 5, friendship: 4 }, sneha: { respect: 3 } },
    },
    requires: ["office_politics"],
    decisions: ["ch2_rumor"],
    completionText:
      "Ten percent of support roles, dressed up as 'role evolution'. What you did with the truth is already part of your reputation.",
  },
  {
    id: "cfo_lunch",
    chapter: 2,
    title: "Lunch with the CFO",
    type: "main",
    giver: "riya",
    location: "Brew & Ledger",
    brief:
      "Riya Kapoor has invited you to lunch at Brew & Ledger. Bring your brain — she wants to know what you think nobody is saying about the Q3 numbers.",
    description:
      "Talk to Riya, meet her at Brew & Ledger, and order lunch. Say something worth hearing and the CFO will remember your name.",
    objectives: [
      { id: "talk_riya", type: "talk", targetId: "riya", dialogue: "cfo_lunch_ch2", text: "Accept Riya Kapoor's lunch invitation" },
      { id: "go_cafe", type: "goto", text: "Meet Riya at Brew & Ledger", scene: "cafe", position: [0, 0, 3], radius: 3 },
      { id: "lunch", type: "interact", targetId: "cafe_lunch", text: "Sit down for the lunch special", scene: "cafe" },
    ],
    rewards: {
      money: 6000,
      xp: 240,
      reputation: 4,
      relationships: { riya: { trust: 4, respect: 4 } },
    },
    requires: ["rumor_mill"],
    completionText:
      "Lunch with the CFO: terrifying, illuminating, and the best meal you've had since starting. She's watching your numbers now.",
  },
  {
    id: "wacc_overtime",
    chapter: 2,
    title: "WACC Overtime",
    type: "side",
    giver: "priya",
    location: "Floor 14 · Finance Bay",
    brief:
      "Priya is rebuilding the department's WACC template and wants a sanity check on Meridian's own cost of capital. Work it out, and she'll owe you one.",
    description:
      "Use the finance whiteboard in the meeting room after talking to Priya. Calculate CAPM, the after-tax cost of debt, and Meridian's WACC.",
    objectives: [
      { id: "talk_priya", type: "talk", targetId: "priya", dialogue: "help_ch2", text: "Help Priya rebuild the WACC template" },
      { id: "wacc", type: "finance", targetId: "wacc_atlas", text: "Work through Meridian's cost of capital", scene: "hq_office", position: [0, 0, -16.2], hint: "Use the finance whiteboard in the meeting room" },
    ],
    rewards: {
      money: 9000,
      xp: 300,
      reputation: 4,
      relationships: { priya: { trust: 8, respect: 6, friendship: 4 }, riya: { respect: 3 } },
    },
    requires: ["rumor_mill"],
    completionText:
      "Cost of equity 14.77%, after-tax cost of debt 6.30%, WACC 14.53%. Priya checks your cells, nods once, and that's that.",
  },
  {
    id: "networking_night",
    chapter: 2,
    title: "District Networking Night",
    type: "side",
    giver: "neha",
    location: "Conference Centre",
    brief:
      "Neha Joshi has put your name down for the district networking evening at the Conference Centre. Investors, founders, recruiters — and free canapés.",
    description:
      "Talk to Neha, head to the Conference Centre, and work the networking lounge. A conversation tonight can open doors for years.",
    objectives: [
      { id: "talk_neha", type: "talk", targetId: "neha", dialogue: "networking_ch2", text: "Get the networking invitation from Neha Joshi" },
      { id: "go_conf", type: "goto", text: "Arrive at the Conference Centre", scene: "conference", position: [0, 0, 6], radius: 3.5 },
      { id: "network", type: "interact", targetId: "conf_network", text: "Work the networking lounge", scene: "conference" },
    ],
    rewards: {
      money: 5000,
      xp: 220,
      reputation: 7,
      relationships: { neha: { friendship: 5, trust: 4 }, rahul: { friendship: 4 } },
    },
    requires: ["office_politics"],
    completionText:
      "Three conversations, two business cards, one genuine connection. You're no longer invisible in the district.",
  },

  // ======================================================================
  // CHAPTER 3 — THE FIRST FINANCIAL ASSIGNMENT
  // ======================================================================
  {
    id: "first_assignment",
    chapter: 3,
    title: "The First Financial Assignment",
    type: "main",
    giver: "meera",
    location: "Floor 14 · Finance Bay & Boardroom",
    brief:
      "Meera Khanna wants a five-year DCF on Lumen Systems, the acquisition target everyone in the district is whispering about. Build it. Defend it.",
    description:
      "Get the parameters from Meera and Riya, then build the Lumen DCF: forecast cash flows, terminal value, enterprise value, equity value and value per share.",
    objectives: [
      { id: "talk_meera", type: "talk", targetId: "meera", dialogue: "mentor_ch3", text: "Get the assignment from Meera Khanna" },
      { id: "talk_riya", type: "talk", targetId: "riya", dialogue: "assignment_ch3", text: "Confirm the assumptions with Riya Kapoor" },
      { id: "dcf", type: "finance", targetId: "dcf_lumen", text: "Build the Lumen Systems DCF", scene: "hq_office", position: [-6, 0, -4.6], hint: "Use your workstation or the whiteboard at Launchpad Hub" },
      { id: "print", type: "interact", targetId: "office_printer", text: "Optional: print the model for the committee pack", optional: true, scene: "hq_office" },
    ],
    rewards: {
      money: 26000,
      xp: 420,
      reputation: 8,
      items: ["doc_dcf"],
      relationships: { meera: { respect: 8, trust: 6 }, riya: { trust: 5, respect: 5 } },
    },
    requires: ["cfo_lunch"],
    completionText:
      "₹1,104.7 per share. Lumen's founder is asking for far more, but for the first time you have a number you can defend.",
  },
  {
    id: "boardroom_rehearsal",
    chapter: 3,
    title: "Boardroom Rehearsal",
    type: "main",
    giver: "meera",
    location: "Floor 14 · Boardroom",
    brief:
      "Meera is staging a mock board session in the boardroom. Present the quarterly story on the big screen and survive her cross-examination.",
    description:
      "Meet Meera in the boardroom, present the quarterly review on the boardroom screen, and defend your valuation against her hardest question.",
    objectives: [
      { id: "goto_board", type: "goto", text: "Meet Meera in the 14th-floor boardroom", scene: "hq_office", position: [16, 0, -8.8], radius: 2.8 },
      { id: "talk_meera", type: "talk", targetId: "meera", dialogue: "boardroom_ch3", text: "Face Meera's cross-examination" },
      { id: "presentation", type: "finance", targetId: "present_q3", text: "Present the quarterly story on the boardroom screen", scene: "hq_office", position: [16, 0, -15.4], hint: "Interact with the boardroom screen" },
    ],
    rewards: {
      money: 18000,
      xp: 320,
      reputation: 6,
      relationships: { meera: { respect: 6, trust: 4 }, sanjay: { respect: 3 } },
    },
    requires: ["first_assignment"],
    completionText:
      "You didn't freeze. Meera's verdict: 'You'll do.' From her, that's a glowing reference.",
  },
  {
    id: "startup_pitch",
    chapter: 3,
    title: "Founders & Spreadsheets",
    type: "side",
    giver: "ishita",
    location: "Launchpad Hub",
    brief:
      "Ishita Roy, founder of Lumen Systems, wants feedback from someone who actually reads a cash flow statement. Visit Launchpad Hub and take a look at her demo.",
    description:
      "Talk to Ishita, take a look at the demo stage at Launchpad Hub, and share your conclusions with Riya.",
    objectives: [
      { id: "talk_ishita", type: "talk", targetId: "ishita", text: "Meet Ishita Roy at Launchpad Hub" },
      { id: "demo", type: "interact", targetId: "startup_demo", text: "Review the Lumen demo at the demo stage", scene: "startup" },
      { id: "talk_riya", type: "talk", targetId: "riya", text: "Share your read on Lumen with Riya Kapoor" },
    ],
    rewards: {
      money: 8000,
      xp: 240,
      reputation: 5,
      relationships: { ishita: { friendship: 8, trust: 6 }, riya: { respect: 3 } },
    },
    requires: ["boardroom_rehearsal"],
    completionText:
      "Lumen's product is real. So is Ishita's stubbornness. Riya files your notes for the deal team.",
  },
  {
    id: "career_boost",
    chapter: 3,
    title: "Invest in Yourself",
    type: "side",
    giver: "neha",
    location: "Ashford Business School",
    brief:
      "Neha says the best analysts never stop being students. Visit Ashford Business School, check the Career Development Board, and catch up with her.",
    description:
      "Head to Ashford Business School across the district, spend any skill points you've earned, and talk to Neha.",
    objectives: [
      { id: "go_school", type: "goto", text: "Visit Ashford Business School", scene: "school", position: [0, 0, 7.4], radius: 3 },
      { id: "career", type: "interact", targetId: "school_career", text: "Check the Career Development Board", scene: "school" },
      { id: "talk_neha", type: "talk", targetId: "neha", text: "Catch up with Neha Joshi" },
    ],
    rewards: { money: 4000, xp: 160, reputation: 3, skillPoints: 1, relationships: { neha: { friendship: 5 } } },
    requires: ["office_politics"],
    completionText: "A new skill, a new contact, a free skill point. Career capital compounds too.",
  },

  // ======================================================================
  // CHAPTER 4 — OFFICE POLITICS
  // ======================================================================
  {
    id: "rivals_gambit",
    chapter: 4,
    title: "The Rival's Gambit",
    type: "main",
    giver: "karan",
    location: "Floor 14 & Executive Floor",
    brief:
      "Someone accessed the Atlas files from Karan Bhatia's desk. Kabir saw something. Dev can pull the audit trail. How you handle it decides who trusts you.",
    description:
      "Confront Karan, get Kabir's account, ask Dev for the audit trail, then bring your findings to Vikram. Every choice here echoes into the boardroom.",
    objectives: [
      { id: "talk_kabir", type: "talk", targetId: "kabir", dialogue: "sabotage_ch4", text: "Ask Kabir Shah what he saw" },
      { id: "talk_dev", type: "talk", targetId: "dev", dialogue: "leak_ch5", text: "Ask Dev Patel for the audit trail" },
      { id: "talk_karan", type: "talk", targetId: "karan", dialogue: "sabotage_ch4", text: "Confront Karan Bhatia" },
      { id: "talk_vikram", type: "talk", targetId: "vikram", text: "Bring your findings to Vikram Malhotra" },
    ],
    rewards: {
      money: 16000,
      xp: 380,
      reputation: 8,
      items: ["doc_evidence"],
      relationships: { dev: { trust: 5 }, vikram: { trust: 4 } },
    },
    requires: ["boardroom_rehearsal"],
    decisions: ["ch4_karan"],
    completionText:
      "The Bhatia file is complete. What you do with leverage — and who you protect — says more about you than any model.",
  },
  {
    id: "cfo_alliance",
    chapter: 4,
    title: "Dinner with the CFO",
    type: "main",
    giver: "riya",
    location: "Osteria Nove",
    brief:
      "Riya is testing whether you can hold your own in a business dinner. Book the private booth at Osteria Nove and talk strategy with the CFO.",
    description:
      "Talk to Riya, then meet her at Osteria Nove and hold a strategy dinner in the private booth. This is where allies are made.",
    objectives: [
      { id: "talk_riya", type: "talk", targetId: "riya", text: "Accept Riya's dinner invitation" },
      { id: "go_restaurant", type: "goto", text: "Meet Riya at Osteria Nove", scene: "restaurant", position: [6, 0, 3.2], radius: 2.6 },
      { id: "booth", type: "interact", targetId: "rest_booth", text: "Host the strategy dinner in the private booth", scene: "restaurant" },
    ],
    rewards: {
      money: 12000,
      xp: 300,
      reputation: 6,
      relationships: { riya: { trust: 8, respect: 6, friendship: 4 } },
    },
    requires: ["rivals_gambit"],
    completionText:
      "By dessert, Riya has told you things about the board that aren't in any memo. You have an ally where it counts.",
  },
  {
    id: "gala_night",
    chapter: 4,
    title: "The Charity Gala",
    type: "side",
    giver: "rahul",
    location: "Conference Centre",
    brief:
      "Rahul's charity gala is the social event of the quarter. Arjun is attending. So is a board member who matters. Work the room.",
    description:
      "Talk to Rahul, head to the Conference Centre, and work the networking lounge during the gala.",
    objectives: [
      { id: "talk_rahul", type: "talk", targetId: "rahul", dialogue: "gala_ch4", text: "Get the gala brief from Rahul Sethi" },
      { id: "go_conf", type: "goto", text: "Arrive at the charity gala", scene: "conference", position: [0, 0, 6], radius: 3.5 },
      { id: "network", type: "interact", targetId: "conf_network", text: "Work the gala networking lounge", scene: "conference" },
    ],
    rewards: {
      money: 10000,
      xp: 280,
      reputation: 9,
      relationships: { rahul: { friendship: 8, trust: 5 }, sanjay: { respect: 4 } },
    },
    requires: ["rivals_gambit"],
    completionText:
      "'Cautiously optimistic' worked again. You shook the right hands, and one of them belongs to Sanjay Mehta.",
  },
  {
    id: "priya_burnout",
    chapter: 4,
    title: "Two Sugars, No Sleep",
    type: "side",
    giver: "priya",
    location: "Floor 14 · Finance Bay",
    brief:
      "Priya has been at her desk until midnight all week. She'd never ask for help — so bring her a coffee and make her talk.",
    description: "Check on Priya, then bring her a coffee from the Floor 14 machine. Small things keep good people in the building.",
    objectives: [
      { id: "talk_priya", type: "talk", targetId: "priya", dialogue: "burnout_ch5", text: "Check in on Priya Nair" },
      { id: "coffee", type: "interact", targetId: "office_coffee", text: "Bring Priya a coffee from the machine", scene: "hq_office" },
    ],
    rewards: {
      money: 3000,
      xp: 200,
      reputation: 3,
      relationships: { priya: { friendship: 10, trust: 8 } },
    },
    requires: ["rivals_gambit"],
    completionText: "Priya left at seven. She'll never admit it was because of you.",
  },

  // ======================================================================
  // CHAPTER 5 — THE CORPORATE CRISIS
  // ======================================================================
  {
    id: "crisis_at_meridian",
    chapter: 5,
    title: "Crisis at Meridian",
    type: "main",
    giver: "riya",
    location: "Meridian Capital · Floor 14 & Executive Suite",
    brief:
      "Markets have repriced risk overnight. Riya needs the stressed WACC before the emergency board call, and Arjun needs a recommendation he can act on.",
    description:
      "Get the new parameters from Riya, recalculate Meridian's WACC at the finance whiteboard, take the elevator to the executive floor, and brief Arjun.",
    objectives: [
      { id: "talk_riya", type: "talk", targetId: "riya", dialogue: "crisis_ch5", text: "Get the crisis brief from Riya Kapoor" },
      { id: "wacc", type: "finance", targetId: "wacc_crisis", text: "Recalculate Meridian's stressed WACC", scene: "hq_office", position: [0, 0, -16.2], hint: "Use the finance whiteboard in the meeting room" },
      { id: "go_exec", type: "goto", text: "Take the elevator to the executive floor (Floor 32)", scene: "hq_exec", position: [12, 0, 0], radius: 4, hint: "Use the elevator on Floor 14" },
      { id: "brief_arjun", type: "talk", targetId: "arjun", dialogue: "crisis_ch5", text: "Brief Arjun Mehta on the new hurdle rate" },
    ],
    rewards: {
      money: 30000,
      xp: 460,
      reputation: 9,
      relationships: { riya: { trust: 8, respect: 8 }, arjun: { trust: 5, respect: 6 } },
    },
    requires: ["cfo_alliance"],
    decisions: ["ch5_truth"],
    completionText:
      "Stressed WACC: 17.23%. The old pipeline no longer clears the hurdle. Arjun listened — and now the board is waiting.",
  },
  {
    id: "the_story_we_tell",
    chapter: 5,
    title: "The Story We Tell",
    type: "main",
    giver: "sneha",
    location: "Floor 14 & Conference Centre",
    brief:
      "The wires are running a story that Meridian is overexposed to Atlas. Sneha needs a communications call; Aditya Verma needs to hear the plan.",
    description:
      "Talk to Sneha about how to handle the press, then find Aditya Verma and get Northstar's read on the disclosure.",
    objectives: [
      { id: "talk_sneha", type: "talk", targetId: "sneha", dialogue: "crisis_comms_ch5", text: "Decide the communications strategy with Sneha Rao" },
      { id: "talk_aditya", type: "talk", targetId: "aditya", text: "Get Northstar's read from Aditya Verma" },
    ],
    rewards: {
      money: 14000,
      xp: 320,
      reputation: 8,
      relationships: { sneha: { trust: 6, respect: 5 }, aditya: { trust: 6, respect: 4 } },
    },
    requires: ["crisis_at_meridian"],
    decisions: ["ch5_comms"],
    completionText:
      "The statement went out with a real number and a real plan. The share price steadied by the close. Trust, it turns out, is a tradable asset.",
  },
  {
    id: "all_nighter",
    chapter: 5,
    title: "The Contingency Pack",
    type: "side",
    giver: "priya",
    location: "Floor 14 · Corporate Finance",
    brief:
      "If the board rejects the disclosure plan, Priya wants a contingency pack ready. Print the numbers and get them to her before the next bell.",
    description: "Log in at your workstation, print the contingency pack, and get Priya's sign-off.",
    objectives: [
      { id: "computer", type: "interact", targetId: "office_computer", text: "Compile the contingency pack at your workstation", scene: "hq_office" },
      { id: "printer", type: "interact", targetId: "office_printer", text: "Print the contingency pack", scene: "hq_office" },
      { id: "talk_priya", type: "talk", targetId: "priya", text: "Get Priya Nair's sign-off" },
    ],
    rewards: { money: 12000, xp: 280, reputation: 4, relationships: { priya: { trust: 8, respect: 6 } } },
    requires: ["crisis_at_meridian"],
    completionText: "Contingency pack printed, checked and signed. Priya's exact words: 'Nothing to fix. Weird.'",
  },

  // ======================================================================
  // CHAPTER 6 — THE MAJOR ACQUISITION
  // ======================================================================
  {
    id: "project_atlas",
    chapter: 6,
    title: "Project Atlas",
    type: "main",
    giver: "meera",
    location: "Launchpad Hub & Executive Suite",
    brief:
      "This is the real thing. Negotiate with Ishita Roy at Launchpad Hub, give Arjun your recommendation, and win over Northstar's Aditya Verma.",
    description:
      "Get Meera's briefing, meet Ishita at Launchpad Hub, present your recommendation to Arjun on the executive floor, and satisfy Aditya Verma's diligence.",
    objectives: [
      { id: "talk_meera", type: "talk", targetId: "meera", dialogue: "atlas_ch6", text: "Get the Atlas mandate from Meera Khanna" },
      { id: "go_startup", type: "goto", text: "Head to Launchpad Hub to meet Lumen's founder", scene: "startup", position: [0, 0, 2], radius: 3.2 },
      { id: "talk_ishita", type: "talk", targetId: "ishita", dialogue: "acquisition_ch6", text: "Negotiate with Ishita Roy" },
      { id: "talk_arjun", type: "talk", targetId: "arjun", dialogue: "atlas_ch6", text: "Give Arjun Mehta your recommendation" },
      { id: "talk_aditya", type: "talk", targetId: "aditya", dialogue: "investor_ch6", text: "Win over Aditya Verma of Northstar" },
    ],
    rewards: {
      money: 40000,
      xp: 520,
      reputation: 12,
      items: ["doc_atlas"],
      relationships: { meera: { trust: 6, respect: 5 }, ishita: { trust: 6 }, arjun: { trust: 4 } },
    },
    requires: ["the_story_we_tell"],
    decisions: ["ch6_atlas", "ch6_aditya"],
    completionText:
      "You've stared down a founder, a CEO and an investor in the same week. Project Atlas is real, and your name is on it.",
  },
  {
    id: "due_diligence",
    chapter: 6,
    title: "Due Diligence",
    type: "main",
    giver: "aditya",
    location: "Northbridge Bank",
    brief:
      "Aditya wants the cap table, contracts and key-person risk verified against original documents. The escrow records are held at Northbridge Bank.",
    description: "Talk to Aditya, visit Northbridge Bank on the north side of the district, and check the escrow vault.",
    objectives: [
      { id: "talk_aditya", type: "talk", targetId: "aditya", dialogue: "diligence_ch6", text: "Get the diligence checklist from Aditya Verma" },
      { id: "go_bank", type: "goto", text: "Visit Northbridge Bank", scene: "bank", position: [0, 0, 3], radius: 3.5 },
      { id: "vault", type: "interact", targetId: "bank_vault", text: "Verify the escrow records in the safe deposit vault", scene: "bank" },
    ],
    rewards: {
      money: 25000,
      xp: 380,
      reputation: 7,
      relationships: { aditya: { trust: 8, respect: 5 } },
    },
    requires: ["project_atlas"],
    completionText:
      "The records check out — and you spotted a change-of-control clause nobody else read. Aditya is quietly impressed.",
  },
  {
    id: "board_memo",
    chapter: 6,
    title: "The Board Memo",
    type: "main",
    giver: "riya",
    location: "Floor 14, Executive Floor & Boardroom",
    brief:
      "Before the acquisition can go to a vote, the board needs a memo. Riya wants the numbers checked, and Sanjay Mehta needs to be briefed — in person.",
    description:
      "Work with Riya, review the memo on the executive workstation, and secure Sanjay Mehta's attention on the executive floor.",
    objectives: [
      { id: "talk_riya", type: "talk", targetId: "riya", text: "Get Riya Kapoor's sign-off on the Atlas memo" },
      { id: "go_exec", type: "goto", text: "Take the elevator to the executive floor (Floor 32)", scene: "hq_exec", position: [12, 0, 0], radius: 4 },
      { id: "exec_pc", type: "interact", targetId: "exec_computer", text: "Review the board memo at the executive workstation", scene: "hq_exec" },
      { id: "talk_sanjay", type: "talk", targetId: "sanjay", text: "Brief Sanjay Mehta on Project Atlas" },
    ],
    rewards: {
      money: 30000,
      xp: 420,
      reputation: 9,
      relationships: { riya: { trust: 6 }, sanjay: { trust: 6, respect: 4 } },
    },
    requires: ["due_diligence"],
    completionText:
      "The memo is filed. Sanjay read every footnote — and for the first time, he looked at you like a successor rather than a junior.",
  },
  {
    id: "coffee_with_ishita",
    chapter: 6,
    title: "The Founder's Why",
    type: "side",
    giver: "ishita",
    location: "Launchpad Hub & Brew & Ledger",
    brief:
      "Ishita wants to explain why she's really selling Lumen. Hear her out, then continue the conversation over lunch at Brew & Ledger.",
    description: "Talk to Ishita about life after the deal, then meet up at Brew & Ledger.",
    objectives: [
      { id: "talk_ishita", type: "talk", targetId: "ishita", dialogue: "founder_ch6", text: "Ask Ishita Roy what happens after the deal" },
      { id: "go_cafe", type: "goto", text: "Meet at Brew & Ledger", scene: "cafe", position: [0, 0, 3], radius: 3 },
      { id: "lunch", type: "interact", targetId: "cafe_lunch", text: "Have lunch with Ishita", scene: "cafe" },
    ],
    rewards: { money: 6000, xp: 240, reputation: 4, relationships: { ishita: { friendship: 10, trust: 8 } } },
    requires: ["project_atlas"],
    completionText: "Ishita isn't cashing out — she's choosing a partner. You believe her now.",
  },

  // ======================================================================
  // CHAPTER 7 — THE PROMOTION BATTLE
  // ======================================================================
  {
    id: "promotion_battle",
    chapter: 7,
    title: "The Promotion Battle",
    type: "main",
    giver: "vikram",
    location: "Floor 14 · Corporate Finance",
    brief:
      "Vikram is retiring. One manager's chair. Two candidates: you and Kabir. Build your case with Vikram, Kabir, Riya and — if you dare — Neha's outside offer.",
    description:
      "Talk to Vikram about the seat, agree on the terms of the contest with Kabir, get Riya's backing, and hear what Neha has to say.",
    objectives: [
      { id: "talk_vikram", type: "talk", targetId: "vikram", dialogue: "promotion_ch7", text: "Talk to Vikram Malhotra about the manager seat" },
      { id: "talk_kabir", type: "talk", targetId: "kabir", dialogue: "promotion_ch7", text: "Settle the ground rules with Kabir Shah" },
      { id: "talk_riya", type: "talk", targetId: "riya", dialogue: "promotion_ch7", text: "Get Riya Kapoor's view on the promotion" },
      { id: "talk_neha", type: "talk", targetId: "neha", dialogue: "offer_ch7", text: "Optional: hear Neha Joshi's outside offer", optional: true },
    ],
    rewards: { money: 20000, xp: 420, reputation: 7, relationships: { vikram: { trust: 5 }, riya: { respect: 4 } } },
    requires: ["board_memo"],
    decisions: ["ch7_style", "ch7_offer"],
    completionText:
      "The boardroom is booked for four. Kabir is sharpening his slides. So are you.",
  },
  {
    id: "board_presentation",
    chapter: 7,
    title: "The Boardroom",
    type: "main",
    giver: "riya",
    location: "Floor 14 · Boardroom",
    brief:
      "Seven minutes, one slide, one board. Present Project Atlas and the quarterly story, then hear Arjun's verdict. This is where careers turn.",
    description:
      "Meet Sanjay before the session, present Project Atlas at the boardroom screen, and get Arjun's verdict.",
    objectives: [
      { id: "talk_sanjay", type: "talk", targetId: "sanjay", text: "Meet Sanjay Mehta before the presentation" },
      { id: "present", type: "finance", targetId: "present_atlas", text: "Present Project Atlas to the board", scene: "hq_office", position: [16, 0, -15.4], hint: "Use the boardroom screen on Floor 14" },
      { id: "talk_arjun", type: "talk", targetId: "arjun", text: "Hear Arjun Mehta's verdict" },
    ],
    rewards: {
      money: 45000,
      xp: 520,
      reputation: 12,
      items: ["laptop_pro"],
      relationships: { arjun: { respect: 8, trust: 5 }, sanjay: { respect: 6 } },
    },
    requires: ["promotion_battle"],
    completionText:
      "You presented the deal of the year to the board of Meridian Capital — and didn't blink. The elevator to the executive floor is waiting.",
  },
  {
    id: "mentors_gambit",
    chapter: 7,
    title: "The Mentor's Gambit",
    type: "side",
    giver: "meera",
    location: "Floor 14 & Executive Floor",
    brief:
      "Meera is putting her reputation behind you in the boardroom. Ask her what she needs, and sound out Sanjay Mehta before the vote.",
    description: "Talk to Meera, then speak with Sanjay Mehta on the executive floor.",
    objectives: [
      { id: "talk_meera", type: "talk", targetId: "meera", text: "Ask Meera Khanna how to win the board" },
      { id: "talk_sanjay", type: "talk", targetId: "sanjay", text: "Sound out Sanjay Mehta" },
    ],
    rewards: { money: 10000, xp: 260, reputation: 6, relationships: { meera: { trust: 8, respect: 5 }, sanjay: { trust: 4 } } },
    requires: ["board_memo"],
    completionText: "Meera's advice: 'Don't try to be impressive. Try to be useful.' Sanjay's advice: 'Read the footnotes.'",
  },
  {
    id: "outside_offer",
    chapter: 7,
    title: "The Other Door",
    type: "side",
    giver: "neha",
    location: "Meridian Capital · Lobby",
    brief:
      "A rival firm wants a Senior Manager and Neha thinks you're a fit. Decide whether to use the offer as leverage — and whether to tell Vikram.",
    description: "Hear Neha's offer, then talk it through with Vikram before you decide.",
    objectives: [
      { id: "talk_neha", type: "talk", targetId: "neha", dialogue: "offer_ch7", text: "Discuss the outside offer with Neha Joshi" },
      { id: "talk_vikram", type: "talk", targetId: "vikram", text: "Tell Vikram Malhotra about the offer" },
    ],
    rewards: { money: 8000, xp: 260, reputation: 4, relationships: { neha: { friendship: 5, trust: 4 }, vikram: { trust: 4 } } },
    requires: ["board_memo"],
    decisions: ["ch7_offer"],
    completionText: "Whether it was leverage or a genuine option, you know your market value now — and so does Vikram.",
  },

  // ======================================================================
  // CHAPTER 8 — THE EXECUTIVE FLOOR
  // ======================================================================
  {
    id: "executive_floor",
    chapter: 8,
    title: "The Executive Floor",
    type: "main",
    giver: "sanjay",
    location: "Floor 32 · Executive Suite & Boardroom",
    brief:
      "The board convenes on the 32nd floor. Answer Sanjay's question, hear Arjun out, and present your case at the boardroom display. Then the vote is called.",
    description:
      "Take the executive elevator to Floor 32, speak with Sanjay and Arjun, then present your case at the boardroom display. The board's vote — and your ending — is decided by everything you've done.",
    objectives: [
      { id: "go_exec", type: "goto", text: "Take the executive elevator to Floor 32", scene: "hq_exec", position: [12, 0, 2], radius: 4 },
      { id: "talk_sanjay", type: "talk", targetId: "sanjay", dialogue: "board_ch8", text: "Answer Sanjay Mehta's question" },
      { id: "talk_arjun", type: "talk", targetId: "arjun", dialogue: "final_ch8", text: "Give Arjun Mehta your final recommendation" },
      { id: "vote", type: "decision", targetId: "board_vote", text: "Present your case at the boardroom display and call the vote", scene: "hq_exec", position: [0, 0, -13.6], hint: "Interact with the Boardroom Display" },
    ],
    rewards: {
      money: 60000,
      xp: 600,
      reputation: 15,
      relationships: { sanjay: { trust: 5 }, arjun: { trust: 5 } },
    },
    requires: ["board_presentation"],
    decisions: ["ch8_sanjay", "board_vote"],
    completionText:
      "The vote is in. Whatever the board decided, you walked into the room as the person you became across this journey.",
  },
  {
    id: "legacy",
    chapter: 8,
    title: "Legacy",
    type: "main",
    giver: "arjun",
    location: "Meridian Capital & Meridian District",
    brief:
      "One last conversation with Sanjay and Arjun, then step outside the tower. The city is waiting — and so is the next chapter of your career.",
    description:
      "Hear Sanjay's final word, talk to Arjun, then step out into Meridian District to close the story.",
    objectives: [
      { id: "talk_sanjay", type: "talk", targetId: "sanjay", dialogue: "legacy_ch8", text: "Hear Sanjay Mehta's final word" },
      { id: "talk_arjun", type: "talk", targetId: "arjun", dialogue: "legacy_ch8", text: "Talk to Arjun Mehta" },
      { id: "go_city", type: "goto", text: "Step outside and take a breath in Meridian District", scene: "city", position: [0, 0, 26], radius: 4 },
    ],
    rewards: { money: 100000, xp: 900, reputation: 20 },
    requires: ["executive_floor"],
    completionText:
      "The story of your first year at Meridian Capital comes to a close — with new doors open and a city that knows your name.",
  },
];

export const MISSION_MAP: Record<string, MissionDef> = Object.fromEntries(MISSIONS.map((m) => [m.id, m]));

export function getMission(id: string): MissionDef | undefined {
  return MISSION_MAP[id];
}
