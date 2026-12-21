import type { SocialActionId } from "@/game/types";

// ---------------------------------------------------------------------------
// Social simulation: authored, per-character responses for the four voluntary
// social moves available in the conversation hub. These are deterministic
// rule-based reactions (no fake "AI memory") — real relationship metrics,
// daily cooldowns and remembered moments are persisted in the game store.
// ---------------------------------------------------------------------------

export interface SocialActionMeta {
  id: SocialActionId;
  label: string;
  hint: string;
  tone: "warm" | "professional" | "bold" | "sarcastic" | "empathetic" | "neutral";
  successHint: string;
}

export const SOCIAL_ACTIONS: SocialActionMeta[] = [
  {
    id: "help",
    label: "Offer to help",
    hint: "Lend a hand with their workload · Friendship +2, Trust +2, Respect +1",
    tone: "empathetic",
    successHint: "Once per day",
  },
  {
    id: "collaborate",
    label: "Propose collaborating",
    hint: "Find common ground on a shared problem · Respect +2, Trust +2, eases rivalry",
    tone: "bold",
    successHint: "Once per day",
  },
  {
    id: "negotiate",
    label: "Negotiate",
    hint: "Make a case using your numbers and standing · high risk, high respect",
    tone: "professional",
    successHint: "Once per day",
  },
  {
    id: "disagree",
    label: "Push back",
    hint: "Disagree on the record · earns respect if trust is strong, costs goodwill if not",
    tone: "bold",
    successHint: "Once per day",
  },
];

export const HELP_LINES: Record<string, string> = {
  arjun:
    "Good. Then pull the three assumptions I'll attack in the Atlas model and put a number behind each one. I want them on my desk before I ask.",
  riya: "Then rebuild the downside sensitivity without touching my formatting. If the numbers hold, I'll know you're serious.",
  kabir: "Help? ... Fine. Pressure-test my comparable set. If you find a better peer, I'll owe you one — and I hate owing people.",
  ananya: "Actually, yes. Help me prep the new-hire floor deck? I'll bring the gossip, you bring the structure.",
  vikram: "Help means finishing without being asked twice. Take the archive reconciliation. And don't make me chase you for it.",
  meera: "Take the Lumen management questions and cut them to five. If you can't defend each one, it doesn't belong in the room.",
  rahul: "Yes! Help me frame the town-hall storyboard. Keep it human — I'll handle the lighting and the charm.",
  priya: "The footnote on page fourteen is wrong. Fix the sources and I'll review your model tonight. Bring coffee.",
  dev: "Perfect timing. The dashboard's throwing ghosts into the reconciliation feed. Want to help me trace them?",
  sneha: "I need a plain-English paragraph on the Atlas numbers before the press calls. No jargon. Then we'll see.",
  aditya: "Help me understand what Meridian actually believes. Send me your base case — and the case you'd never show the board.",
  neha: "I'm shortlisting for a fintech role on the side. Help me pressure-test a candidate's take-home? It's a good favour to bank.",
  karan: "You want to help my desk? Find out why our hedge costs are climbing and I'll stop calling corporate finance a brake pedal.",
  sanjay: "Sit with me for ten minutes and explain the Atlas synergy number from first principles. No slides.",
  ishita: "If Meridian is serious about Lumen, help me map which of my engineers you'll keep. That's the only help that matters.",
};

export const COLLABORATE_LINES: Record<string, string> = {
  arjun: "Collaboration is a word people use when they want half the credit. Bring me a thesis that survives one question and we'll talk.",
  riya: "Fine. You build the cash flow, I'll stress it. Just don't fall in love with your own forecast.",
  kabir: "A team-up? ... I take the model, you take the room. Try not to make me regret it.",
  ananya: "I'd love that. You handle the room, I'll handle the people — and we compare notes after.",
  vikram: "We can work together when your work stops needing my signature. Start by keeping me informed before I ask.",
  meera: "Good. Deal teams are built on people who do the unglamorous half. You take diligence, I'll open the doors.",
  rahul: "A joint project? I'll get everyone in the room. You make the numbers sing. This is going to be fun.",
  priya: "We can split it: I'll check the arithmetic, you check the story. When both agree, we present.",
  dev: "Ambitious. You bring the finance questions, I'll build the data pipeline. We can demo it before Friday.",
  sneha: "A partnership? I shape the message, you keep the facts bulletproof. If either slips, we both own it.",
  aditya: "I work with people who disagree with me honestly. If you're one of them, we'll get along.",
  neha: "Let's do it. You meet my candidates, I'll give you the unvarnished view of who's worth your time.",
  karan: "You want to collaborate? Bring a number I can charge for, and I'll let you through the door.",
  sanjay: "I have grown tired of working with people who only say yes. Let's see what you'd do differently.",
  ishita: "Then help me protect the team that built Lumen. The rest of the integration can wait.",
};

export const NEGOTIATE_WIN_LINES: Record<string, string> = {
  arjun: "You've made your case with numbers. I still may overrule you — but I'll pay for the argument.",
  riya: "I'll sign off on the framework, on one condition: you document every assumption before you leave tonight.",
  kabir: "Fine. We call it a draw and both present. But I'm keeping the first slot.",
  ananya: "Deal — I'll handle the room and give you the credit you asked for. Just don't make me do the slides.",
  vikram: "We'll do it your way. If it goes wrong, you get one chance to fix it before I take over.",
  meera: "Accepted. You get the client meeting — and your first honest test under fire.",
  rahul: "Agreed! More budget than I expected, less than I wanted. That's a negotiation, right?",
  priya: "I'll trade the extra hour for a clean assumptions sheet. Don't make me chase you for footnotes.",
  dev: "Deal. You okay the data access, I'll get you the reconciliation before market open. You're learning.",
  sneha: "That's fair. I'll hold the story until your numbers close — but not a minute after.",
  aditya: "You're better than you looked. I'll take the meeting on your terms — provided the numbers survive diligence.",
  neha: "Done. I'll put your name forward for the panel. One favour: don't make me look like a poor judge of character.",
  karan: "You've got nerve. Fine, I'll sign the information-sharing addendum — but my desk gets the first look.",
  sanjay: "Your terms are reasonable. I'll support the proposal — and I'll be watching how you hold the others to it.",
  ishita: "Agreed. Stay on the call with me through the board review, and I'll bring my team to theirs. Fair?",
};

export const DISAGREE_WIN_LINES: Record<string, string> = {
  arjun: "Good. The last person who agreed with me cost us nine figures. Keep disagreeing — with evidence.",
  riya: "You're right to push back. I was testing whether you'd defend the number. Apparently you can.",
  kabir: "Okay, I didn't see that. ... Say that again in front of Vikram and I'll owe you one.",
  ananya: "You're right. I didn't want to hear it, but I'm glad you said it. That's why I trust you.",
  vikram: "I dislike being corrected in the bay. But your point is sound, so I'll take the hit and fix it.",
  meera: "You have a spine. Remember that when the partner pushes back twice as hard — that's the real test.",
  rahul: "Ouch, fair. I'll change the messaging. Thanks for not letting me walk into that one.",
  priya: "Finally, someone who reads the footnotes. You're right. I'll adjust the model.",
  dev: "Huh. You're right. I was so close to the dashboard I forgot to check the pipeline. Good catch.",
  sneha: "That's the right call. I was writing for the headline, not the truth. Don't tell anyone I said that.",
  aditya: "There it is. I trust a number more when someone is willing to argue against it. Proceed.",
  neha: "Fair point. I was pushing too hard. I'll slow down and listen more over the next call.",
  karan: "I don't like you being right in public. But I respect it. We'll settle this in the next meeting.",
  sanjay: "You remind me of someone I used to work with. Thank you for saying what I needed to hear.",
  ishita: "You're right. I've been defending my team so hard I stopped hearing them. That's on me.",
};

export type SocialFlavor = {
  warmth: number;
  ambition: number;
  formality: number;
  humor: number;
  volatility: number;
};

export function negotiateFailLine(firstName: string, flavor: SocialFlavor, rivalry: number): string {
  if (rivalry > 32) {
    return `${firstName} lets the silence do the work. "Come back when you've got leverage, not just a good argument."`;
  }
  if (flavor.formality >= 75 || flavor.ambition >= 85) {
    return `${firstName} doesn't blink. "Bring me something I can't get from the person behind you."`;
  }
  if (flavor.warmth >= 70) {
    return `${firstName} smiles, but it doesn't reach the eyes. "I like you — but charm isn't a term sheet. Show me the numbers first."`;
  }
  return `${firstName} taps the page once. "Not yet. The numbers aren't quite there — tighten them and try me again."`;
}

export function disagreeFailLine(firstName: string, flavor: SocialFlavor): string {
  if (flavor.warmth >= 70) {
    return `${firstName} looks hurt before the composure returns. "I didn't ask for a verdict. I asked for a colleague."`;
  }
  if (flavor.ambition >= 85 || flavor.volatility >= 60) {
    return `${firstName} doesn't blink. "Opinions are cheap in this building. Bring me results — then we'll talk about where I'm wrong."`;
  }
  return `${firstName} closes the file. "Noted. I'd hold that thought until you've seen the rest of the numbers."`;
}
