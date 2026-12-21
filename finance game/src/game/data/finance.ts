import type { FinanceTaskDef, FinanceTable } from "@/game/types";

const q3Income: FinanceTable = {
  title: "Meridian Capital — Consolidated Income Statement (Q3 FY26)",
  columns: ["₹ crore", "Q3 FY26"],
  rows: [
    ["Revenue", 8420],
    ["Cost of goods sold", 3180],
    ["Gross profit", 5240],
    ["SG&A", 2110],
    ["R&D", 420],
    ["EBITDA", 2710],
    ["Depreciation & amortisation", 380],
    ["EBIT", 2330],
    ["Interest expense", 290],
    ["Profit before tax", 2040],
    ["Tax (25%)", 510],
    ["Net income", 1530],
  ],
  note: "Fictional dataset prepared for the CORPORATE LIFE training programme.",
};

const q3Balance: FinanceTable = {
  title: "Meridian Capital — Balance Sheet (Q3 FY26)",
  columns: ["₹ crore", "Q3 FY26"],
  rows: [
    ["Cash & equivalents", 1240],
    ["Accounts receivable", 2100],
    ["Inventory", 640],
    ["Current assets", 3980],
    ["PP&E", 4620],
    ["Intangibles & goodwill", 1800],
    ["Total assets", 10400],
    ["Accounts payable", 1180],
    ["Short-term debt", 900],
    ["Current liabilities", 2080],
    ["Long-term debt", 3600],
    ["Total liabilities", 5680],
    ["Shareholders' equity", 4720],
    ["Total liabilities & equity", 10400],
  ],
};

const marketData: FinanceTable = {
  title: "Meridian Capital — Market Data",
  columns: ["Metric", "Value"],
  rows: [
    ["Share price", "₹412"],
    ["Shares outstanding", "30 crore (300 million)"],
    ["Market capitalisation", "₹123,600 crore"],
    ["Total debt", "₹3,600 crore"],
    ["Cash", "₹1,240 crore"],
    ["Net debt", "₹2,360 crore"],
    ["Beta", 1.18],
    ["Risk-free rate (10Y G-sec)", "7.1%"],
    ["Equity risk premium", "6.5%"],
    ["Pre-tax cost of debt", "8.4%"],
    ["Marginal tax rate", "25%"],
  ],
};

const dcfTable: FinanceTable = {
  title: "Lumen Systems — Unlevered Free Cash Flow Forecast",
  columns: ["Year", "1", "2", "3", "4", "5"],
  rows: [
    ["FCF (₹ crore)", 180, 240, 320, 410, 500],
    ["WACC", "12.5%", "12.5%", "12.5%", "12.5%", "12.5%"],
    ["Terminal growth", "3.5%", "3.5%", "3.5%", "3.5%", "3.5%"],
  ],
  note: "Net cash at closing: ₹120 crore. Diluted shares: 4 crore (40 million).",
};

const salaryTable: FinanceTable = {
  title: "Market Compensation — Corporate Finance Analyst (Mumbai)",
  columns: ["Data point", "Value"],
  rows: [
    ["Base salary range", "₹18–24 LPA"],
    ["Market median base", "₹21 LPA"],
    ["Target bonus", "20% of base"],
    ["Signing bonus (market)", "₹1.5 LPA"],
    ["Your current offer", "₹16.5 LPA"],
    ["Your finance skill level", "See character sheet"],
  ],
};

const quarterTable: FinanceTable = {
  title: "Meridian Capital — Quarterly Operating Review",
  columns: ["Metric", "Q2 FY26", "Q3 FY26", "Change"],
  rows: [
    ["Revenue (₹ crore)", 7980, 8420, "+5.5%"],
    ["Gross margin", "61.1%", "62.2%", "+110 bps"],
    ["EBITDA margin", "31.0%", "32.2%", "+120 bps"],
    ["Net income (₹ crore)", 1390, 1530, "+10.1%"],
    ["Free cash flow (₹ crore)", 1180, 1340, "+13.6%"],
    ["Net debt (₹ crore)", 3540, 3260, "−₹280 crore"],
    ["Return on equity", "30.1%", "32.4%", "+230 bps"],
  ],
};

const crisisTable: FinanceTable = {
  title: "Meridian Capital — Stress Case (Chapter 5)",
  columns: ["Input", "Value"],
  rows: [
    ["Risk-free rate", "7.8%"],
    ["Beta (stressed)", 1.42],
    ["Equity risk premium", "7.0%"],
    ["Pre-tax cost of debt", "10.2%"],
    ["Tax rate", "25%"],
    ["Market value of equity", "₹98,000 crore"],
    ["Market value of debt", "₹5,200 crore"],
  ],
};

export const FINANCE_TASKS: FinanceTaskDef[] = [
  {
    id: "fs_q3",
    title: "The First Analysis",
    company: "Meridian Capital",
    kind: "statement",
    difficulty: 1,
    context:
      "Vikram drops the Q3 pack on your desk. 'Margins, liquidity, leverage, returns. Don't narrate — calculate.' The printer is still warm.",
    tables: [q3Income, q3Balance],
    steps: [
      {
        id: "gross_margin",
        prompt: "Gross margin = gross profit ÷ revenue. Enter as a percentage.",
        formula: "(Revenue − COGS) ÷ Revenue × 100",
        unit: "percent",
        answer: 62.2,
        tolerance: 0.6,
        hint: "Gross profit is ₹5,240 crore on ₹8,420 crore of revenue.",
        explanation:
          "5,240 ÷ 8,420 = 0.6223, or 62.2%. Gross margin measures pricing power after direct delivery costs.",
      },
      {
        id: "operating_margin",
        prompt: "Operating (EBIT) margin = EBIT ÷ revenue. Enter as a percentage.",
        formula: "EBIT ÷ Revenue × 100",
        unit: "percent",
        answer: 27.7,
        tolerance: 0.6,
        hint: "EBIT is after SG&A, R&D and depreciation, but before interest and tax.",
        explanation:
          "2,330 ÷ 8,420 = 27.7%. The 34.5-point gap between gross and operating margin is the cost of running the firm.",
      },
      {
        id: "current_ratio",
        prompt: "Current ratio = current assets ÷ current liabilities.",
        formula: "Current assets ÷ Current liabilities",
        unit: "ratio",
        answer: 1.91,
        tolerance: 0.06,
        hint: "Current assets are ₹3,980 crore; current liabilities are ₹2,080 crore.",
        explanation:
          "3,980 ÷ 2,080 = 1.91×. Above 1.0 means short-term obligations are covered; 1.9 is comfortable for a financial firm.",
      },
      {
        id: "debt_equity",
        prompt: "Debt-to-equity = total debt ÷ shareholders' equity. Use short- and long-term debt.",
        formula: "(Short-term debt + Long-term debt) ÷ Equity",
        unit: "ratio",
        answer: 0.95,
        tolerance: 0.05,
        hint: "Total debt = ₹900 + ₹3,600 = ₹4,500 crore. Equity = ₹4,720 crore.",
        explanation:
          "4,500 ÷ 4,720 = 0.95×. Modest leverage for a capital-markets business, but interest coverage still matters.",
      },
      {
        id: "roe",
        prompt: "Return on equity = net income ÷ shareholders' equity. Enter as a percentage.",
        formula: "Net income ÷ Equity × 100",
        unit: "percent",
        answer: 32.4,
        tolerance: 0.8,
        hint: "Net income is ₹1,530 crore. Equity is ₹4,720 crore.",
        explanation:
          "1,530 ÷ 4,720 = 32.4%. High ROE can come from strong margins or from leverage — here it is mostly margin-driven.",
      },
    ],
    closingExplanation: [
      "Margins tell you how profitably the firm converts revenue. Liquidity tells you whether it survives a bad quarter. Leverage tells you how much of the return belongs to creditors. ROE tells you what is left for owners.",
      "The correct first move is always to compare these ratios with the company's own history and with peers — a single quarter is a photograph, not a film.",
    ],
    rewardXP: 180,
    rewardMoney: 9000,
    flag: "analysis_complete",
  },
  {
    id: "wacc_atlas",
    title: "Project Atlas — Cost of Capital",
    company: "Meridian Capital",
    kind: "wacc",
    difficulty: 2,
    context:
      "Riya slides the market data across the table. 'Before we bid for Lumen, tell me what our capital actually costs. If the deal can't clear this hurdle, we walk.'",
    tables: [marketData],
    steps: [
      {
        id: "cost_equity",
        prompt: "Cost of equity using CAPM. Enter as a percentage.",
        formula: "Ke = Rf + β × ERP",
        unit: "percent",
        answer: 14.77,
        tolerance: 0.12,
        hint: "7.1% + 1.18 × 6.5%.",
        explanation:
          "7.1 + 1.18 × 6.5 = 14.77%. Equity holders demand this return because they bear residual risk.",
      },
      {
        id: "after_tax_debt",
        prompt: "After-tax cost of debt. Enter as a percentage.",
        formula: "Kd(after tax) = Pre-tax Kd × (1 − tax rate)",
        unit: "percent",
        answer: 6.3,
        tolerance: 0.1,
        hint: "8.4% × (1 − 25%).",
        explanation:
          "8.4 × 0.75 = 6.3%. Interest is tax-deductible, so the government shares part of the cost.",
      },
      {
        id: "equity_weight",
        prompt: "Equity weight in the capital structure (E ÷ V), as a percentage.",
        formula: "E ÷ (E + D) × 100",
        unit: "percent",
        answer: 97.17,
        tolerance: 0.3,
        hint: "Market cap ₹123,600 crore; total debt ₹3,600 crore.",
        explanation:
          "123,600 ÷ 127,200 = 97.17%. Market values — not book values — are used for WACC.",
      },
      {
        id: "wacc",
        prompt: "Weighted average cost of capital. Enter as a percentage.",
        formula: "WACC = We × Ke + Wd × Kd(after tax)",
        unit: "percent",
        answer: 14.53,
        tolerance: 0.15,
        hint: "Use weights of 97.17% equity and 2.83% debt.",
        explanation:
          "0.9717 × 14.77% + 0.0283 × 6.3% = 14.53%. Any Atlas project must earn more than this to create value.",
      },
    ],
    closingExplanation: [
      "WACC is the minimum return a company must earn on its investments. It blends the required return of equity (CAPM) and the after-tax cost of debt, weighted by market values.",
      "A low-debt company has a WACC close to its cost of equity. That makes the equity risk premium and beta the dominant levers — small changes move the hurdle rate a lot.",
    ],
    rewardXP: 260,
    rewardMoney: 14000,
    flag: "wacc_complete",
  },
  {
    id: "dcf_lumen",
    title: "Lumen Systems — DCF Valuation",
    company: "Lumen Systems",
    kind: "dcf",
    difficulty: 3,
    context:
      "Meera books the small boardroom. 'Lumen's founder thinks she's worth two billion. Build the DCF and tell me what the business is actually worth — not what the story is worth.'",
    tables: [dcfTable],
    steps: [
      {
        id: "pv_fcf",
        prompt: "Sum of the present values of the five explicit FCF years (₹ crore).",
        formula: "Σ FCFt ÷ (1 + WACC)^t",
        unit: "currency",
        answer: 1107.8,
        tolerance: 10,
        hint: "Discount 180, 240, 320, 410 and 500 at 12.5%. The sum is about ₹1,108 crore.",
        explanation:
          "The explicit forecast contributes about ₹1,108 crore of present value. Each year is discounted separately because cash arrives at different times.",
      },
      {
        id: "terminal_value",
        prompt: "Terminal value at the end of Year 5 using the Gordon growth method (₹ crore).",
        formula: "TV = FCF5 × (1 + g) ÷ (WACC − g)",
        unit: "currency",
        answer: 5750,
        tolerance: 30,
        hint: "500 × 1.035 ÷ (0.125 − 0.035).",
        explanation:
          "500 × 1.035 = 517.5; divided by 0.09 = ₹5,750 crore. This is the value of all cash flows after Year 5, expressed at the end of Year 5.",
      },
      {
        id: "pv_terminal",
        prompt: "Present value of the terminal value (₹ crore).",
        formula: "PV(TV) = TV ÷ (1 + WACC)^5",
        unit: "currency",
        answer: 3190.8,
        tolerance: 25,
        hint: "Divide ₹5,750 crore by 1.125^5 (≈1.802).",
        explanation:
          "₹5,750 ÷ 1.802 ≈ ₹3,191 crore. Notice that the terminal value is the majority of the valuation — and the most assumption-sensitive part.",
      },
      {
        id: "enterprise_value",
        prompt: "Enterprise value = PV of explicit FCFs + PV of terminal value (₹ crore).",
        formula: "EV = Σ PV(FCF) + PV(TV)",
        unit: "currency",
        answer: 4298.6,
        tolerance: 30,
        hint: "About ₹1,108 + ₹3,191 crore.",
        explanation:
          "Enterprise value is the value of the operating business to all capital providers, before adding cash or subtracting debt.",
      },
      {
        id: "equity_value",
        prompt: "Equity value = enterprise value + net cash (₹ crore).",
        formula: "Equity value = EV + Cash − Debt",
        unit: "currency",
        answer: 4418.6,
        tolerance: 30,
        hint: "Lumen has ₹120 crore of net cash.",
        explanation:
          "₹4,299 + ₹120 = ₹4,419 crore. Equity holders own what remains after creditors are satisfied.",
      },
      {
        id: "per_share",
        prompt: "DCF value per share (₹). Lumen has 4 crore diluted shares.",
        formula: "Equity value ÷ Diluted shares",
        unit: "currency",
        answer: 1104.7,
        tolerance: 8,
        hint: "Divide ₹4,418.6 crore by 4 crore shares.",
        explanation:
          "₹4,419 ÷ 4 = ₹1,104.7 per share. Against a rumoured ask of ₹1,450, the DCF says the founder's price embeds heroic assumptions.",
      },
      {
        id: "insight",
        prompt: "Which conclusion is best supported by the model?",
        formula: "Interpretation",
        unit: "multiple",
        answer: "Terminal value is about 74% of EV, so WACC and terminal growth deserve the most scrutiny.",
        choices: [
          "Terminal value is about 74% of EV, so WACC and terminal growth deserve the most scrutiny.",
          "The explicit forecast drives most of the value, so Year 1 cash flow matters most.",
          "Because the DCF is higher than book value, the acquisition is automatically accretive.",
          "A higher WACC would increase the valuation because risk creates opportunity.",
        ],
        hint: "Compare PV(TV) with EV.",
        explanation:
          "₹3,191 ÷ ₹4,299 ≈ 74%. In most DCFs the terminal value dominates, which is why good analysts present a WACC/growth sensitivity table alongside the base case.",
      },
    ],
    closingExplanation: [
      "A DCF converts future cash into today's money. The enterprise value belongs to all capital providers; subtract net debt to get equity value; divide by diluted shares for a per-share value.",
      "Always test the terminal value: vary WACC and terminal growth, and show the board a range rather than a single heroic number.",
    ],
    rewardXP: 420,
    rewardMoney: 26000,
    flag: "dcf_complete",
  },
  {
    id: "negotiation_salary",
    title: "The Compensation Conversation",
    company: "Meridian Capital — HR",
    kind: "negotiation",
    difficulty: 2,
    context:
      "Ananya closes the door. 'Your offer is below market. I can go back to comp with a number, but you need to justify it with data, not vibes.'",
    tables: [salaryTable],
    steps: [
      {
        id: "market_median",
        prompt: "What is the market median base salary (₹ LPA)?",
        formula: "Median of the market range",
        unit: "number",
        answer: 21,
        tolerance: 0.01,
        hint: "It is stated directly in the market data.",
        explanation:
          "The median is ₹21 LPA. Anchoring on the median — not the bottom of the range — is the first rule of negotiation.",
      },
      {
        id: "target_ask",
        prompt: "A defensible ask: 10% above the market median (₹ LPA).",
        formula: "Median × 1.10",
        unit: "number",
        answer: 23.1,
        tolerance: 0.3,
        hint: "21 × 1.10.",
        explanation:
          "₹23.1 LPA. A 10% premium is defensible when your skills and mandate exceed the typical analyst profile; asking for 40% above median without evidence is not.",
      },
      {
        id: "total_comp",
        prompt: "First-year cash compensation at the target base: base + 20% target bonus + ₹1.5 LPA signing (₹ LPA).",
        formula: "Base × 1.20 + Signing",
        unit: "number",
        answer: 29.22,
        tolerance: 0.4,
        hint: "23.1 × 1.2 = 27.72; add 1.5.",
        explanation:
          "₹29.22 LPA total cash. Negotiating the package rather than only the base gives both sides room to trade.",
      },
    ],
    closingExplanation: [
      "Negotiation is applied finance: know the market distribution, quantify your differentiated value, anchor on evidence, and negotiate the whole package.",
      "A successful conversation raises your base salary in-game and permanently increases your annual earnings. A weak one leaves money on the table.",
    ],
    rewardXP: 220,
    rewardMoney: 0,
    flag: "negotiation_complete",
  },
  {
    id: "present_q3",
    title: "The Quarterly Story",
    company: "Meridian Capital",
    kind: "presentation",
    difficulty: 2,
    context:
      "The boardroom is full. Sanjay Mehta is at the head of the table. You have seven minutes and one slide. Choose what is true, quantify it, and land the message.",
    tables: [quarterTable],
    steps: [
      {
        id: "revenue_growth",
        prompt: "Quarter-over-quarter revenue growth (%).",
        formula: "(Q3 revenue − Q2 revenue) ÷ Q2 revenue × 100",
        unit: "percent",
        answer: 5.51,
        tolerance: 0.15,
        hint: "(8,420 − 7,980) ÷ 7,980.",
        explanation:
          "440 ÷ 7,980 = 5.51%. Revenue growth alone is not the story — the margin expansion is what made it valuable.",
      },
      {
        id: "margin_bps",
        prompt: "EBITDA margin expansion in basis points.",
        formula: "(Q3 margin − Q2 margin) × 100",
        unit: "number",
        answer: 120,
        tolerance: 2,
        hint: "32.2% − 31.0% = 1.2 percentage points.",
        explanation:
          "1.2 percentage points = 120 bps. Basis points keep small margin changes precise in conversation.",
      },
      {
        id: "true_statements",
        prompt: "Select the three statements fully supported by the data.",
        formula: "Evidence discipline",
        unit: "multiple",
        answer: [
          "Revenue grew 5.5% while EBITDA margin expanded 120 bps.",
          "Net income grew 10.1%, faster than revenue, on margin expansion.",
          "Net debt fell by ₹280 crore, improving the leverage profile.",
        ],
        choices: [
          "Revenue grew 5.5% while EBITDA margin expanded 120 bps.",
          "Net income grew 10.1%, faster than revenue, on margin expansion.",
          "Net debt fell by ₹280 crore, improving the leverage profile.",
          "Gross margin contracted, which explains the decline in net income.",
          "Free cash flow declined despite higher EBITDA.",
          "Return on equity fell because equity grew faster than earnings.",
        ],
        correctChoices: [
          "Revenue grew 5.5% while EBITDA margin expanded 120 bps.",
          "Net income grew 10.1%, faster than revenue, on margin expansion.",
          "Net debt fell by ₹280 crore, improving the leverage profile.",
        ],
        hint: "Three are true. The others contradict the table.",
        explanation:
          "Revenue +5.5%, net income +10.1%, net debt −₹280 crore. Gross margin expanded, FCF rose 13.6%, and ROE rose 230 bps — the three false statements invert the data.",
      },
      {
        id: "key_message",
        prompt: "What is the strongest one-line message for the board?",
        formula: "So-what test",
        unit: "multiple",
        answer: "Profitable growth: revenue rose 5.5% while margins expanded, lifting EPS and reducing leverage.",
        choices: [
          "Profitable growth: revenue rose 5.5% while margins expanded, lifting EPS and reducing leverage.",
          "Revenue grew, which is good, and we should celebrate the quarter.",
          "Costs are rising and the company is therefore in danger.",
          "The quarter was flat, but next quarter will definitely be better.",
        ],
        hint: "A board message needs a direction, a driver, and a consequence.",
        explanation:
          "The strongest message links growth, margin, and balance-sheet improvement into one causal sentence. Boards remember the 'so what', not the table.",
      },
    ],
    closingExplanation: [
      "Presenting numbers is not the same as presenting insight. State what changed, why it changed, and what it means for capital allocation.",
      "Always lead with the message, support it with two or three verified numbers, and be explicit about what you do not yet know.",
    ],
    rewardXP: 320,
    rewardMoney: 22000,
    flag: "presentation_complete",
  },
  {
    id: "wacc_crisis",
    title: "The Crisis Hurdle Rate",
    company: "Meridian Capital",
    kind: "wacc",
    difficulty: 3,
    context:
      "Markets have repriced risk. Arjun needs a new hurdle rate before the emergency board call. 'The old WACC is fiction now. Recalculate it — fast and right.'",
    tables: [crisisTable],
    steps: [
      {
        id: "cost_equity",
        prompt: "Stressed cost of equity (%).",
        formula: "Ke = Rf + β × ERP",
        unit: "percent",
        answer: 17.74,
        tolerance: 0.12,
        hint: "7.8% + 1.42 × 7.0%.",
        explanation: "7.8 + 9.94 = 17.74%. Higher beta and a higher risk-free rate both raise the required return.",
      },
      {
        id: "after_tax_debt",
        prompt: "After-tax cost of debt (%).",
        formula: "Kd × (1 − tax)",
        unit: "percent",
        answer: 7.65,
        tolerance: 0.1,
        hint: "10.2% × 0.75.",
        explanation: "10.2 × 0.75 = 7.65%.",
      },
      {
        id: "equity_weight",
        prompt: "Equity weight (%).",
        formula: "E ÷ (E + D) × 100",
        unit: "percent",
        answer: 94.96,
        tolerance: 0.2,
        hint: "98,000 ÷ 103,200.",
        explanation: "98,000 ÷ 103,200 = 94.96%.",
      },
      {
        id: "wacc",
        prompt: "Stressed WACC (%).",
        formula: "WACC = We × Ke + Wd × Kd(after tax)",
        unit: "percent",
        answer: 17.23,
        tolerance: 0.15,
        hint: "0.9496 × 17.74 + 0.0504 × 7.65.",
        explanation:
          "16.84 + 0.39 = 17.23%. The hurdle rate has risen 270 bps — several planned projects no longer create value.",
      },
    ],
    closingExplanation: [
      "In a crisis, the cost of capital rises: investors demand more compensation for risk, and borrowing becomes more expensive. Projects that looked attractive at 14.5% may destroy value at 17.2%.",
      "This is why capital budgeting must be dynamic. A hurdle rate is a market price, not a permanent number.",
    ],
    rewardXP: 380,
    rewardMoney: 30000,
    flag: "crisis_wacc_complete",
  },
];

const atlasDealTable: FinanceTable = {
  title: "Project Atlas — Proposed Acquisition of Lumen Systems",
  columns: ["Item", "₹ crore"],
  rows: [
    ["Offer price for 100% equity", 4800],
    ["Lumen standalone DCF equity value", 4418.6],
    ["PV of expected synergies", 650],
    ["PV of integration costs", 220],
    ["Lumen net cash (already in standalone value)", 120],
    ["Meridian shares outstanding (crore)", 30],
  ],
  note: "Values from the Atlas committee pack. Fictional dataset.",
};

export const FINANCE_TASKS_WITH_PRESENTATION: FinanceTaskDef[] = [
  {
    id: "present_atlas",
    title: "Presenting Project Atlas",
    company: "Meridian Capital",
    kind: "presentation",
    difficulty: 3,
    context:
      "The boardroom is silent. Arjun, Sanjay, Riya and Aditya are all watching. This is the presentation that decides whether Atlas happens — and whether you get the executive floor.",
    tables: [atlasDealTable],
    steps: [
      {
        id: "synergy_value",
        prompt: "Synergy-adjusted equity value of Lumen (₹ crore).",
        formula: "Standalone equity value + PV(synergies) − PV(integration costs)",
        unit: "currency",
        answer: 4848.6,
        tolerance: 20,
        hint: "4,418.6 + 650 − 220.",
        explanation:
          "₹4,418.6 + ₹650 − ₹220 = ₹4,848.6 crore. Synergies only count if they exceed the cost of capturing them.",
      },
      {
        id: "value_created",
        prompt: "Value created for Meridian shareholders at the ₹4,800 crore offer price (₹ crore).",
        formula: "Synergy-adjusted value − Offer price",
        unit: "currency",
        answer: 48.6,
        tolerance: 20,
        hint: "4,848.6 − 4,800.",
        explanation:
          "Only ₹48.6 crore of value is created — a razor-thin margin of safety. Almost all of the synergy value is paid away as a premium to Lumen's shareholders.",
      },
      {
        id: "premium_pct",
        prompt: "Premium paid over Lumen's standalone DCF value (%).",
        formula: "(Offer price − Standalone value) ÷ Standalone value × 100",
        unit: "percent",
        answer: 8.63,
        tolerance: 0.4,
        hint: "(4,800 − 4,418.6) ÷ 4,418.6.",
        explanation:
          "381.4 ÷ 4,418.6 = 8.63%. A premium is not wrong — but it has to be earned with credible synergies and protections.",
      },
      {
        id: "deal_insight",
        prompt: "Which conclusion should you lead with?",
        formula: "So-what test",
        unit: "multiple",
        answer: "At ₹4,800 crore the deal creates only ~₹49 crore of value; protect the downside with team retention, an earn-out and a break fee.",
        choices: [
          "At ₹4,800 crore the deal creates only ~₹49 crore of value; protect the downside with team retention, an earn-out and a break fee.",
          "The deal creates ₹650 crore of value, so the price is clearly attractive.",
          "Synergies and integration costs are both non-cash, so they should be ignored.",
          "Because the premium is under 10%, the board does not need to discuss risk.",
        ],
        hint: "Compare value created with the synergy pool.",
        explanation:
          "₹49 crore of value creation against ₹650 crore of claimed synergies means the margin of safety is thin. A strong board presentation names that risk and proposes structural protections.",
      },
    ],
    closingExplanation: [
      "Synergy valuation answers two questions: how much value can the combined company create, and how much of it is being handed to the seller as a premium?",
      "When value creation is thin, structure is your friend: earn-outs tie payment to performance, retention protects key talent, and break fees compensate for deal failure.",
    ],
    rewardXP: 520,
    rewardMoney: 35000,
    flag: "present_atlas_done",
  },
];

export const FINANCE_TASK_MAP: Record<string, FinanceTaskDef> = Object.fromEntries(
  [...FINANCE_TASKS, ...FINANCE_TASKS_WITH_PRESENTATION].map((t) => [t.id, t])
);
