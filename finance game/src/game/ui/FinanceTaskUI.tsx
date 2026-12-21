"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { useGame } from "@/game/state/gameStore";
import { useUI } from "@/game/state/uiStore";
import { FINANCE_TASK_MAP } from "@/game/data/finance";
import type { FinanceStep, FinanceTable } from "@/game/types";
import { audio } from "@/game/systems/audio";
import { Btn, Icon, Kicker, Pill, StatBar, inr } from "./kit";

const UNIT_SUFFIX: Record<string, string> = {
  percent: "%",
  currency: "₹ cr",
  ratio: "×",
  number: "",
};

function defaultTolerance(step: FinanceStep): number {
  if (step.tolerance !== undefined) return step.tolerance;
  switch (step.unit) {
    case "percent":
      return 0.3;
    case "currency":
      return 25;
    case "ratio":
      return 0.06;
    case "number":
      return 0.08;
    default:
      return 0;
  }
}

function parseNumber(raw: string): number | null {
  const cleaned = raw.replace(/[₹,%\s]/g, "").replace(/,/g, "").replace(/−/g, "-").trim();
  if (!cleaned) return null;
  if (!/^-?\d*\.?\d+$/.test(cleaned)) return null;
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : null;
}

const paidConsolation = new Set<string>();

function TaskTable({ table }: { table: FinanceTable }) {
  return (
    <div className="overflow-hidden rounded-2xl border border-white/[0.07] bg-black/25">
      <div className="border-b border-white/[0.06] px-4 py-2.5">
        <div className="text-xs font-semibold text-white/80">{table.title}</div>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-white/[0.06] bg-white/[0.02]">
              {table.columns.map((c, i) => (
                <th key={i} className={`whitespace-nowrap px-3.5 py-2 font-semibold text-white/45 ${i > 0 ? "text-right" : ""}`}>
                  {c}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {table.rows.map((row, ri) => (
              <tr key={ri} className="border-b border-white/[0.035] last:border-0 hover:bg-white/[0.02]">
                {row.map((cell, ci) => (
                  <td
                    key={ci}
                    className={`whitespace-nowrap px-3.5 py-1.5 ${
                      ci === 0 ? "font-medium text-white/70" : "text-right font-mono tabular-nums text-white/85"
                    } ${ri === table.rows.length - 1 ? "font-semibold text-gold-200" : ""}`}
                  >
                    {typeof cell === "number" ? cell.toLocaleString("en-IN") : cell}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {table.note && <div className="border-t border-white/[0.05] px-4 py-2 text-[10px] italic leading-relaxed text-white/30">{table.note}</div>}
    </div>
  );
}

type StepState = "unanswered" | "correct" | "wrong" | "revealed";

export function FinanceTaskUI() {
  const taskId = useUI((s) => s.financeTask);
  const closeFinance = useUI((s) => s.closeFinance);
  const source = useUI((s) => s.financeSource);
  const gameFinanceCompleted = useGame((s) => s.financeCompleted);
  const financeSkill = useGame((s) => s.player.skills.finance);
  const background = useGame((s) => s.player.background);
  const slot = useGame((s) => s.slot);

  const task = taskId ? FINANCE_TASK_MAP[taskId] : undefined;

  const [idx, setIdx] = useState(0);
  const [raw, setRaw] = useState("");
  const [picked, setPicked] = useState<string[]>([]);
  const [states, setStates] = useState<StepState[]>([]);
  const [hintShown, setHintShown] = useState(false);
  const [attempts, setAttempts] = useState(0);
  const [phase, setPhase] = useState<"intro" | "task" | "result">("intro");
  const [feedback, setFeedback] = useState<"none" | "correct" | "wrong">("none");
  const [hintsUsed, setHintsUsed] = useState(0);
  const [result, setResult] = useState<{
    success: boolean;
    correct: number;
    total: number;
    xp: number;
    money: number;
    lines: string[];
  } | null>(null);
  const [confirmExit, setConfirmExit] = useState(false);
  const [revealOpen, setRevealOpen] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const awardedRef = useRef(false);

  // reset when task changes
  useEffect(() => {
    if (!task) return;
    setIdx(0);
    setRaw("");
    setPicked([]);
    setStates(task.steps.map(() => "unanswered"));
    setHintShown(false);
    setAttempts(0);
    setPhase("intro");
    setFeedback("none");
    setHintsUsed(0);
    setResult(null);
    setConfirmExit(false);
    setRevealOpen(false);
    awardedRef.current = false;
  }, [taskId, task]);

  useEffect(() => {
    if (phase !== "task" || feedback !== "none") return;
    const t = window.setTimeout(() => inputRef.current?.focus(), 120);
    return () => window.clearTimeout(t);
  }, [phase, idx, feedback]);

  const step: FinanceStep | undefined = task?.steps[idx];
  const isChoice = step?.unit === "choice" || step?.unit === "multiple";
  const stepTable = step?.table;

  const resetStepInput = useCallback(() => {
    setRaw("");
    setPicked([]);
    setHintShown(false);
    setFeedback("none");
    setAttempts(0);
    setRevealOpen(false);
  }, []);

  const check = useCallback(() => {
    if (!task || !step || feedback !== "none") return;
    let ok = false;
    if (step.unit === "multiple") {
      const correct = step.correctChoices ?? (Array.isArray(step.answer) ? step.answer : []);
      const a = [...picked].sort();
      const b = [...correct].sort();
      ok = a.length === b.length && a.every((v, i) => v === b[i]);
    } else if (step.unit === "choice") {
      const correct = typeof step.answer === "string" ? step.answer : "";
      ok = picked[0] === correct;
    } else {
      const val = parseNumber(raw);
      if (val === null) {
        audio.error();
        setFeedback("wrong");
        setAttempts((a) => a + 1);
        return;
      }
      ok = Math.abs(val - Number(step.answer)) <= defaultTolerance(step);
    }
    if (ok) {
      audio.correct();
      setFeedback("correct");
      setStates((s) => s.map((v, i) => (i === idx ? "correct" : v)));
    } else {
      audio.wrong();
      setFeedback("wrong");
      setAttempts((a) => a + 1);
    }
  }, [task, step, feedback, picked, raw, idx]);

  const revealSolution = useCallback(() => {
    if (!task || !step) return;
    audio.click();
    setFeedback("none");
    setRevealOpen(true);
    setStates((s) => s.map((v, i) => (i === idx && v !== "correct" ? "revealed" : v)));
  }, [task, step, idx]);

  const goNext = useCallback(() => {
    if (!task) return;
    audio.click();
    if (idx >= task.steps.length - 1) {
      finish(task.id);
      return;
    }
    setIdx((i) => i + 1);
    resetStepInput();
  }, [task, idx, resetStepInput]);

  function finish(id: string) {
    if (!taskId || awardedRef.current) return;
    const t = FINANCE_TASK_MAP[taskId];
    if (!t) return;
    // Determine correctness from states (revealed counts wrong, wrong counts wrong)
    // NOTE: the last step's state was updated in check() before Next was available, so read fresh
    const finalStates = states;
    const correct = finalStates.filter((s) => s === "correct").length;
    const total = t.steps.length;
    const success = correct >= Math.ceil(total * 0.7);
    awardedRef.current = true;
    let gained: { xp: number; money: number };
    if (success) {
      gained = useGame.getState().completeFinance(t.id, true, correct, total);
    } else {
      const key = `${slot}:${t.id}`;
      if (!paidConsolation.has(key)) {
        paidConsolation.add(key);
        gained = useGame.getState().completeFinance(t.id, false, correct, total);
      } else {
        gained = { xp: 0, money: 0 };
      }
    }
    setResult({ success, correct, total, xp: gained.xp, money: gained.money, lines: t.closingExplanation });
    setPhase("result");
    if (success) audio.missionComplete();
    void id;
  }

  // ensure a Next after a revealed correct? n/a
  const retake = () => {
    if (!task) return;
    audio.click();
    setIdx(0);
    setRaw("");
    setPicked([]);
    setStates(task.steps.map(() => "unanswered"));
    setHintShown(false);
    setAttempts(0);
    setFeedback("none");
    setHintsUsed(0);
    setRevealOpen(false);
    setPhase("task");
    awardedRef.current = false;
  };

  // keyboard Enter
  useEffect(() => {
    if (!task || phase === "intro" || phase === "result") return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Enter") return;
      if (feedback === "none") {
        if (revealOpen) return;
        e.preventDefault();
        check();
      } else if (feedback === "correct" || revealOpen) {
        e.preventDefault();
        goNext();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [task, phase, feedback, revealOpen, check, goNext]);

  if (!taskId || !task) return null;

  const alreadyDone = Boolean(gameFinanceCompleted[taskId]);
  const total = task.steps.length;
  const correctSoFar = states.filter((s) => s === "correct").length;
  const accent = task.kind === "negotiation" ? "#f0a6c8" : task.kind === "presentation" ? "#7cc4ff" : "#f5cf6b";
  const difficultyLabel = task.difficulty === 1 ? "Foundation" : task.difficulty === 2 ? "Applied" : "Advanced";

  const togglePick = (c: string) => {
    if (feedback === "correct" || revealOpen) return;
    if (feedback === "wrong") setFeedback("none");
    audio.hover();
    if (step?.unit === "multiple") {
      setPicked((p) => (p.includes(c) ? p.filter((x) => x !== c) : [...p, c]));
    } else {
      setPicked([c]);
    }
  };

  const stepCorrectValue = (s: FinanceStep): string => {
    if (s.unit === "multiple") return (s.correctChoices ?? (Array.isArray(s.answer) ? s.answer : [])).join(" · ");
    return String(s.answer);
  };

  const canAttemptNext = feedback === "correct" || revealOpen;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-0 backdrop-blur-md sm:p-6">
      <motion.div
        initial={{ opacity: 0, y: 18, scale: 0.985 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
        className="glass relative flex h-full max-h-[100vh] w-full max-w-6xl flex-col overflow-hidden rounded-none sm:max-h-[94vh] sm:rounded-3xl"
      >
        <div className="h-[2px] w-full flex-none" style={{ background: `linear-gradient(90deg, ${accent}, transparent 70%)` }} />

        {/* header */}
        <div className="flex flex-none items-center gap-3 border-b border-white/[0.07] px-5 py-4 sm:px-7">
          <div className="flex h-10 w-10 flex-none items-center justify-center rounded-xl border" style={{ borderColor: `${accent}44`, background: `${accent}18`, color: accent }}>
            <Icon name={task.kind === "negotiation" ? "handshake" : task.kind === "presentation" ? "presentation" : task.kind === "statement" ? "file-spreadsheet" : task.kind === "dcf" ? "trending-up" : "percent"} size={20} />
          </div>
          <div className="min-w-0 flex-1">
            <Kicker>
              {task.company} · {difficultyLabel} · {source === "boardroom" ? "Boardroom" : source === "whiteboard" ? "Whiteboard" : source === "phone" ? "Phone" : "Workstation"}
            </Kicker>
            <h2 className="truncate text-lg font-semibold tracking-tight text-white sm:text-xl">{task.title}</h2>
          </div>
          <div className="hidden items-center gap-2 sm:flex">
            {alreadyDone && <Pill tone="blue">Review · reduced rewards</Pill>}
            <Pill tone="gold">Finance skill {financeSkill}</Pill>
          </div>
          <button
            onClick={() => {
              if (phase === "result" || phase === "intro") {
                closeFinance();
              } else {
                audio.click();
                setConfirmExit(true);
              }
            }}
            className="flex h-9 w-9 flex-none items-center justify-center rounded-lg border border-white/10 bg-white/[0.03] text-white/60 transition hover:bg-white/10 hover:text-white"
            aria-label="Close"
          >
            <Icon name="x" size={18} />
          </button>
        </div>

        {/* progress strip */}
        <div className="flex flex-none items-center gap-3 border-b border-white/[0.05] bg-black/25 px-5 py-2.5 sm:px-7">
          <div className="flex items-center gap-1.5">
            {task.steps.map((s, i) => {
              const st = states[i] ?? "unanswered";
              const color = st === "correct" ? "#48d597" : st === "wrong" || st === "revealed" ? "#ff6b6b" : i === idx && phase !== "result" ? accent : "rgba(255,255,255,0.16)";
              return (
                <span
                  key={s.id}
                  className="flex h-6 w-6 items-center justify-center rounded-full border text-[10px] font-bold transition"
                  style={{ borderColor: `${color}88`, background: `${color}1f`, color }}
                >
                  {st === "correct" ? <Icon name="check" size={12} /> : st === "wrong" || st === "revealed" ? <Icon name="x" size={12} /> : i + 1}
                </span>
              );
            })}
          </div>
          <div className="ml-auto flex items-center gap-3 text-[11px] text-white/40">
            <span>
              Step {Math.min(idx + 1, total)} of {total}
            </span>
            <span className="hidden sm:inline">·</span>
            <span className="hidden sm:inline">{correctSoFar} correct</span>
          </div>
        </div>

        {/* body */}
        <div className="min-h-0 flex-1 overflow-y-auto">
          {phase === "intro" && (
            <div className="mx-auto flex max-w-3xl flex-col gap-5 px-5 py-7 sm:px-8">
              <div>
                <div className="mb-2 flex flex-wrap items-center gap-2">
                  <Pill tone="gold">{task.kind.toUpperCase()}</Pill>
                  <Pill tone="neutral">{task.steps.length} steps</Pill>
                  <Pill tone="neutral">≈ {Math.max(1, Math.round(task.steps.length * 1.6))} min</Pill>
                  <Pill tone="green">Rewards up to {task.rewardXP} XP{task.rewardMoney ? ` · ${inr(task.rewardMoney)}` : ""}</Pill>
                </div>
                <p className="text-balance font-serif text-xl leading-relaxed text-white/90 sm:text-2xl">{task.context}</p>
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-4">
                  {task.tables.map((t, i) => (
                    <TaskTable key={i} table={t} />
                  ))}
                </div>
                <div className="rounded-2xl border border-white/[0.07] bg-black/25 p-4">
                  <Kicker className="mb-3">What you'll work out</Kicker>
                  <ul className="space-y-2.5">
                    {task.steps.map((s, i) => (
                      <li key={s.id} className="flex gap-2.5 text-[13px] leading-snug text-white/65">
                        <span className="mt-0.5 flex h-5 w-5 flex-none items-center justify-center rounded-md border border-white/10 bg-white/[0.04] font-mono text-[10px] text-white/50">
                          {i + 1}
                        </span>
                        {s.prompt}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className="rounded-2xl border border-white/[0.06] bg-white/[0.025] p-4 text-xs leading-relaxed text-white/45">
                <span className="mr-1.5 font-semibold text-white/70">How it works:</span>
                Work step by step. Hints are free and always available. Tolerance is generous for rounding; you can retry a step, or reveal the worked solution (that step then counts as incorrect). Score 70% or more to pass and earn full rewards.
                {background === "finance_prodigy" && <span className="text-gold-300/80"> The Prodigy background earns 20% more XP here.</span>}
                {alreadyDone && <span className="text-sky-200/80"> You've completed this lab before — replays give 20% XP, no cash, and no skill increase.</span>}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pb-2">
                <Btn variant="ghost" onClick={() => closeFinance()}>
                  Not now
                </Btn>
                <Btn
                  variant="gold"
                  size="lg"
                  icon="play"
                  onClick={() => {
                    audio.open();
                    setPhase("task");
                  }}
                >
                  {alreadyDone ? "Start review" : "Open the model"}
                </Btn>
              </div>
            </div>
          )}

          {phase === "task" && step && (
            <div className="mx-auto grid max-w-6xl gap-5 px-5 py-5 sm:px-7 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
              {/* left: context + tables */}
              <div className="space-y-4">
                <div className="rounded-2xl border border-white/[0.07] bg-black/25 p-4">
                  <Kicker className="mb-1.5">Situation</Kicker>
                  <p className="text-[13px] leading-relaxed text-white/65">{task.context}</p>
                </div>
                {task.tables.map((t, i) => (
                  <TaskTable key={i} table={t} />
                ))}
                {stepTable && <TaskTable table={stepTable} />}
                <div className="hidden rounded-2xl border border-white/[0.06] bg-black/20 p-4 lg:block">
                  <Kicker className="mb-2">Formula sheet</Kicker>
                  <div className="space-y-1.5 font-mono text-[11px] leading-relaxed text-white/45">
                    <div>WACC = (E/V) × Ke + (D/V) × Kd × (1 − t)</div>
                    <div>Ke (CAPM) = Rf + β × ERP</div>
                    <div>EV = Σ FCFₜ / (1 + WACC)ᵗ + TV / (1 + WACC)ⁿ</div>
                    <div>TV = FCFₙ × (1 + g) / (WACC − g)</div>
                    <div>Equity value = EV + Cash − Debt</div>
                    <div>Gross margin = Gross profit ÷ Revenue</div>
                  </div>
                </div>
              </div>

              {/* right: step */}
              <div className="flex flex-col gap-4">
                <div className="rounded-2xl border bg-black/30 p-4 sm:p-5" style={{ borderColor: `${accent}33` }}>
                  <div className="mb-2.5 flex items-center justify-between gap-3">
                    <Kicker>
                      Step {idx + 1} / {total}
                    </Kicker>
                    <div className="flex items-center gap-2">
                      {attempts > 0 && feedback !== "correct" && (
                        <span className="text-[10px] uppercase tracking-[0.14em] text-white/30">
                          {attempts} attempt{attempts > 1 ? "s" : ""}
                        </span>
                      )}
                      <Pill tone="neutral">{step.unit === "percent" ? "Percent" : step.unit === "currency" ? "₹ crore" : step.unit === "ratio" ? "Ratio" : step.unit === "choice" ? "Choose one" : step.unit === "multiple" ? "Select all that apply" : "Number"}</Pill>
                    </div>
                  </div>
                  <p className="text-lg font-medium leading-snug text-white sm:text-xl">{step.prompt}</p>
                  <div className="mt-2 inline-flex items-center gap-2 rounded-lg border border-white/[0.06] bg-white/[0.03] px-2.5 py-1 font-mono text-[11px] text-white/50">
                    <Icon name="sigma" size={12} className="text-gold-300/70" />
                    {step.formula}
                  </div>

                  {/* answer area */}
                  <div className="mt-5">
                    {!isChoice && step.unit !== "multiple" && step.unit !== "choice" && (
                      <div className="flex flex-wrap items-center gap-2">
                        <div className="relative flex-1 min-w-[200px]">
                          <input
                            ref={inputRef}
                            value={raw}
                            onChange={(e) => {
                              setRaw(e.target.value);
                              if (feedback === "wrong") setFeedback("none");
                            }}
                            disabled={feedback === "correct" || revealOpen}
                            inputMode="decimal"
                            autoComplete="off"
                            placeholder="Type your answer…"
                            className="panel-input pr-16 font-mono text-lg disabled:opacity-60"
                          />
                          {UNIT_SUFFIX[step.unit] && (
                            <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 font-mono text-sm text-white/40">
                              {UNIT_SUFFIX[step.unit]}
                            </span>
                          )}
                        </div>
                        <Btn variant="gold" icon="check" onClick={check} disabled={feedback === "correct" || revealOpen || !raw.trim()}>
                          Check
                        </Btn>
                      </div>
                    )}

                    {(step.unit === "choice" || step.unit === "multiple") && (
                      <div className="space-y-2">
                        {(step.choices ?? []).map((c, ci) => {
                          const correctList = step.correctChoices ?? (Array.isArray(step.answer) ? step.answer : typeof step.answer === "string" ? [step.answer] : []);
                          const isPicked = picked.includes(c);
                          const showTruth = feedback === "correct" || revealOpen;
                          const isRight = correctList.includes(c);
                          return (
                            <button
                              key={ci}
                              type="button"
                              onClick={() => togglePick(c)}
                              disabled={feedback === "correct" || revealOpen}
                              className={`flex w-full items-start gap-3 rounded-xl border p-3 text-left text-[13px] leading-snug transition ${
                                showTruth && isRight
                                  ? "border-emerald-300/45 bg-emerald-300/[0.08] text-emerald-50"
                                  : showTruth && isPicked && !isRight
                                    ? "border-rose-300/40 bg-rose-300/[0.07] text-rose-50"
                                    : isPicked
                                      ? "border-gold-400/60 bg-gold-500/[0.09] text-white"
                                      : "border-white/[0.08] bg-white/[0.025] text-white/70 hover:border-white/20 hover:bg-white/[0.05]"
                              }`}
                            >
                              <span
                                className={`mt-0.5 flex h-5 w-5 flex-none items-center justify-center border ${
                                  step.unit === "multiple" ? "rounded-md" : "rounded-full"
                                } ${isPicked ? "border-gold-400 bg-gold-500/30 text-gold-200" : showTruth && isRight ? "border-emerald-300/60 text-emerald-200" : "border-white/20 text-transparent"}`}
                              >
                                <Icon name={isPicked ? "check" : showTruth && isRight ? "check" : "circle"} size={11} />
                              </span>
                              <span className="flex-1">{c}</span>
                            </button>
                          );
                        })}
                        {step.unit === "multiple" && (
                          <div className="flex items-center gap-2 pt-1">
                            <Btn variant="gold" icon="check" onClick={check} disabled={feedback === "correct" || revealOpen || picked.length === 0}>
                              Check selection
                            </Btn>
                            <span className="text-[11px] text-white/35">Selected {picked.length}</span>
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  {/* hint */}
                  <div className="mt-4">
                    {!hintShown && feedback === "none" && !revealOpen && (
                      <button
                        onClick={() => {
                          setHintShown(true);
                          setHintsUsed((h) => h + 1);
                          audio.hover();
                        }}
                        className="flex items-center gap-1.5 text-xs font-medium text-gold-300/75 transition hover:text-gold-200"
                      >
                        <Icon name="lightbulb" size={14} /> Free hint
                      </button>
                    )}
                    {hintShown && (
                      <div className="flex items-start gap-2 rounded-xl border border-gold-500/20 bg-gold-500/[0.06] px-3.5 py-2.5 text-xs leading-relaxed text-gold-100/85">
                        <Icon name="lightbulb" size={14} className="mt-0.5 flex-none text-gold-300" />
                        <span>
                          <span className="mr-1.5 font-semibold uppercase tracking-[0.12em] text-gold-300/70">Hint</span>
                          {step.hint}
                        </span>
                      </div>
                    )}
                  </div>
                </div>

                {/* feedback */}
                <AnimatePresence mode="wait">
                  {feedback === "correct" && (
                    <motion.div
                      key="ok"
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0 }}
                      className="rounded-2xl border border-emerald-300/30 bg-emerald-300/[0.07] p-4"
                    >
                      <div className="mb-1.5 flex items-center gap-2 text-sm font-semibold text-emerald-200">
                        <Icon name="check-circle-2" size={16} /> That's right.
                      </div>
                      <p className="text-[13px] leading-relaxed text-emerald-50/80">{step.explanation}</p>
                      <div className="mt-4 flex justify-end">
                        <Btn variant="gold" icon="arrow-right" onClick={goNext}>
                          {idx >= total - 1 ? "See results" : "Next step"}
                        </Btn>
                      </div>
                    </motion.div>
                  )}

                  {feedback === "wrong" && !revealOpen && (
                    <motion.div
                      key="bad"
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0 }}
                      className="rounded-2xl border border-rose-300/30 bg-rose-300/[0.06] p-4"
                    >
                      <div className="mb-1 flex items-center gap-2 text-sm font-semibold text-rose-200">
                        <Icon name="x-circle" size={16} />
                        {raw.trim() === "" && !isChoice ? "Enter a number first." : "Not quite — check your arithmetic and try again."}
                      </div>
                      <p className="text-xs leading-relaxed text-rose-50/55">
                        Double-check the units and which figures the formula needs. A retry is free; revealing the solution counts this step as incorrect.
                      </p>
                      <div className="mt-3 flex flex-wrap items-center gap-2">
                        <Btn variant="ghost" size="sm" icon="rotate-ccw" onClick={() => setFeedback("none")}>
                          Try again
                        </Btn>
                        <Btn variant="subtle" size="sm" icon="eye" onClick={revealSolution}>
                          Show worked solution
                        </Btn>
                      </div>
                    </motion.div>
                  )}

                  {revealOpen && feedback !== "correct" && (
                    <motion.div
                      key="reveal"
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0 }}
                      className="rounded-2xl border border-amber-300/25 bg-amber-300/[0.06] p-4"
                    >
                      <div className="mb-1.5 flex items-center gap-2 text-sm font-semibold text-amber-100">
                        <Icon name="book-open-check" size={16} /> Worked solution
                      </div>
                      <div className="rounded-lg border border-white/[0.07] bg-black/30 px-3 py-2 font-mono text-xs text-amber-100/90">
                        Answer: {stepCorrectValue(step)}
                      </div>
                      <p className="mt-2.5 text-[13px] leading-relaxed text-amber-50/75">{step.explanation}</p>
                      <div className="mt-4 flex justify-end">
                        <Btn variant="ghost" icon="arrow-right" onClick={goNext}>
                          {idx >= total - 1 ? "See results" : "Next step"}
                        </Btn>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>

                {feedback === "none" && !revealOpen && (
                  <div className="flex items-center justify-between gap-3 px-1 text-[11px] text-white/30">
                    <span>Press Enter to check</span>
                    <button onClick={revealSolution} className="text-white/35 underline decoration-white/15 underline-offset-2 transition hover:text-white/70">
                      I'm stuck — show the solution
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}

          {phase === "result" && result && (
            <div className="mx-auto flex max-w-3xl flex-col gap-5 px-5 py-8 sm:px-8">
              <div className="text-center">
                <div
                  className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl border"
                  style={{
                    borderColor: result.success ? "#48d59755" : "#ffb45455",
                    background: result.success ? "#48d59718" : "#ffb45415",
                    color: result.success ? "#48d597" : "#ffb454",
                  }}
                >
                  <Icon name={result.success ? "graduation-cap" : "refresh-cw"} size={30} />
                </div>
                <Kicker>{task.title}</Kicker>
                <h3 className="mt-1 font-serif text-3xl font-semibold text-white">{result.success ? "Lab passed" : "Not passed yet"}</h3>
                <p className="mt-2 text-sm text-white/50">
                  {result.correct} of {result.total} steps correct ({Math.round((result.correct / Math.max(1, result.total)) * 100)}%). Passing needs 70%.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div className="rounded-2xl border border-white/[0.07] bg-black/25 p-4 text-center">
                  <div className="text-[10px] uppercase tracking-[0.16em] text-white/35">Accuracy</div>
                  <div className="mt-1 font-mono text-xl font-semibold text-white">{Math.round((result.correct / Math.max(1, result.total)) * 100)}%</div>
                </div>
                <div className="rounded-2xl border border-white/[0.07] bg-black/25 p-4 text-center">
                  <div className="text-[10px] uppercase tracking-[0.16em] text-white/35">XP earned</div>
                  <div className="mt-1 font-mono text-xl font-semibold text-sky-200">+{result.xp}</div>
                </div>
                <div className="rounded-2xl border border-white/[0.07] bg-black/25 p-4 text-center">
                  <div className="text-[10px] uppercase tracking-[0.16em] text-white/35">Bonus</div>
                  <div className="mt-1 font-mono text-xl font-semibold text-gold-300">{result.money > 0 ? `+${inr(result.money)}` : "—"}</div>
                </div>
                <div className="rounded-2xl border border-white/[0.07] bg-black/25 p-4 text-center">
                  <div className="text-[10px] uppercase tracking-[0.16em] text-white/35">Hints used</div>
                  <div className="mt-1 font-mono text-xl font-semibold text-white/70">{hintsUsed}</div>
                </div>
              </div>

              <div className="rounded-2xl border border-gold-500/20 bg-gold-500/[0.05] p-5">
                <Kicker className="mb-2">Take this with you</Kicker>
                <div className="space-y-2.5">
                  {result.lines.map((l, i) => (
                    <p key={i} className="text-[13px] leading-relaxed text-gold-50/80">
                      {l}
                    </p>
                  ))}
                </div>
              </div>

              <div className="rounded-2xl border border-white/[0.06] bg-black/25 p-4">
                <Kicker className="mb-2.5">Answer review</Kicker>
                <div className="space-y-1.5">
                  {task.steps.map((s, i) => {
                    const st = states[i] ?? "unanswered";
                    return (
                      <div key={s.id} className="flex items-start gap-2.5 text-xs">
                        <span className={st === "correct" ? "text-signal-green" : "text-signal-red"}>
                          <Icon name={st === "correct" ? "check-circle-2" : "x-circle"} size={14} />
                        </span>
                        <span className="flex-1 text-white/55">{s.prompt}</span>
                        <span className="font-mono text-[11px] text-white/45">{stepCorrectValue(s)}</span>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pb-2">
                {!result.success ? (
                  <>
                    <Btn variant="ghost" icon="log-out" onClick={() => closeFinance()}>
                      Back to the floor
                    </Btn>
                    <Btn variant="gold" icon="rotate-ccw" onClick={retake}>
                      Retake the lab
                    </Btn>
                  </>
                ) : (
                  <>
                    <span className="text-[11px] text-white/35">Your progress has been saved with the next autosave.</span>
                    <Btn variant="gold" icon="arrow-right" onClick={() => closeFinance()}>
                      Continue
                    </Btn>
                  </>
                )}
              </div>
            </div>
          )}
        </div>

        {/* exit confirm */}
        {confirmExit && (
          <div className="absolute inset-0 z-10 flex items-center justify-center bg-black/70 p-6 backdrop-blur-sm">
            <div className="w-full max-w-sm rounded-2xl border border-white/10 bg-[#0a0e16] p-5 shadow-2xl">
              <div className="text-base font-semibold text-white">Leave the lab?</div>
              <p className="mt-1.5 text-sm leading-relaxed text-white/50">Your progress in this attempt will be lost. You can restart it from the workstation any time.</p>
              <div className="mt-4 flex justify-end gap-2">
                <Btn variant="ghost" size="sm" onClick={() => setConfirmExit(false)}>
                  Keep working
                </Btn>
                <Btn variant="danger" size="sm" icon="log-out" onClick={() => closeFinance()}>
                  Leave lab
                </Btn>
              </div>
            </div>
          </div>
        )}
      </motion.div>
    </div>
  );
}
