"use client";
/** @registry name="agent-cli" type="ui" title="Agent CLI" description="A coding agent's terminal session, replayed from a script of run events or shown still from a plain list: prompts, thinking, tool calls with folded output, custom results and inline diffs, a todo checklist, a numbered permission prompt, a status line with your own segments and an input with a slash-command menu. Eight looks, a named header for each look (NeutralHeader, ClaudeHeader, CodexHeader, GrokHeader, OpencodeHeader, AntigravityHeader, HermesHeader, PiHeader), and the parts (CliFrame, CliPrompt, CliToolCall, CliPermission, CliDiff, CliTodos, CliStatus) to build your own screen." */

import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { cn, focusRing } from "@/registry/knowns/lib/knowns/utils";
import type { AgentEvent } from "@/registry/knowns/lib/knowns/types";
import type { AgentRun } from "@/registry/knowns/lib/knowns/run";
import { modelIcon } from "@/registry/knowns/lib/knowns/icons/model-icons";
import { MotionStyle, prefersReducedMotion } from "@/registry/knowns/lib/knowns/motion";
import { Button } from "../button";
import { Slider } from "../slider";
import { SegmentedControl } from "../segmented-control";
import { SKINS, TERMINAL_GLYPH, type AgentCliPreset } from "../agent-cli-core/agent-cli-core";
import { CliFrame, CliMessage, type CliWelcome, CliPermission, CliPrompt, CliStatus, CliThinking, CliTodos, CliToolCall, CliWorking } from "./agent-cli-parts";
import {
  DEFAULT_COMMANDS,
  SPEEDS,
  advanceClock,
  announce,
  endOf,
  formatClock,
  formatTokens,
  gateOf,
  runEventsAt,
  segmentsFor,
  sessionAt,
  stillView,
  type Block,
  type CliEntry,
  type PermissionChoice,
  type ScriptStep,
  type SegmentsProp,
  type SessionView,
  type SlashCommand,
  type StillSession,
  type ToolView,
} from "../agent-cli-core/agent-cli-core";

export type {
  CliEntry,
  CliEvent,
  CliToolEntry,
  DiffSource,
  PermissionChoice,
  ScriptEvent,
  ScriptStep,
  SegmentsProp,
  SequenceItem,
  SessionView,
  SlashCommand,
  StatusSegment,
  StillSession,
  TodoSeed,
  ToolView,
} from "../agent-cli-core/agent-cli-core";
export { sequence, endOf, defaultSegments, DEFAULT_COMMANDS } from "../agent-cli-core/agent-cli-core";
export type { AgentCliPreset, Skin } from "../agent-cli-core/agent-cli-core";
export { PRESETS, SKINS } from "../agent-cli-core/agent-cli-core";
export { AntigravityBlockMark, BlockWordmark, DotMark, HermesHero, HermesWordmark, PiBlockMark, PixelSprite, TERMINAL_GLYPH, useCliLook } from "../agent-cli-core/agent-cli-core";
export * from "./agent-cli-parts";

export interface AgentCliProps {
  /** A replayed session: run-store events and terminal events with their start times (build it with `sequence`). */
  steps?: ScriptStep[];
  /** A still session instead: what is on screen, as a plain list. No timeline, so no replay controls. */
  entries?: CliEntry[];
  /** For a still session: header, plan, status and a waiting permission prompt. */
  session?: StillSession;
  /** What the input holds in a still session; "/de" shows the slash menu open. */
  input?: string;
  /** The launch screen each look opens with: version, user, org, tips, whatsNew, headline, menu, commands, logo. */
  welcome?: CliWelcome;
  /** Which look. Default "neutral". */
  preset?: AgentCliPreset;
  /** The small "who is running" mark beside the agent's name. Default: the model logo for a known agent, else a terminal glyph. */
  agentMark?: ReactNode;
  /** Controlled replay time in ms. */
  time?: number;
  defaultTime?: number | "end";
  onTimeChange?: (time: number) => void;
  /** Controlled playing state. */
  playing?: boolean;
  onPlayingChange?: (playing: boolean) => void;
  /** Start playing on its own: true at mount, "in-view" once half of it is on screen. Reduced motion shows the end instead. */
  autoPlay?: boolean | "in-view";
  speed?: number;
  defaultSpeed?: number;
  onSpeedChange?: (speed: number) => void;
  /** Play, pause, seek and speed under the terminal, when there is a timeline. Default true. */
  controls?: boolean;
  /** A permission prompt was answered, by the person or by the script. */
  onApprove?: (id: string, choice: PermissionChoice) => void;
  /** The person sent a line from the input (after the replay, or with no steps). Without it the input is read only. */
  onSubmit?: (text: string) => void;
  /** A slash command was taken from the menu. Without it the command is sent through onSubmit as `/name`. */
  onCommand?: (name: string) => void;
  /** The menu's commands, yours included. Default: help, clear, model, plan, undo, cost. */
  commands?: SlashCommand[];
  /** Modes Shift+Tab cycles through, with onModeChange. */
  modes?: string[];
  onModeChange?: (mode: string) => void;
  /** The status line's segments, or a function of the session and its own (add yours to `defaults`). */
  statusSegments?: SegmentsProp;
  /** Your own view under a tool call, by its name or for all: gets the call with its span input and output. */
  renderResult?: (tool: ToolView) => ReactNode;
  /** Mirror the replay into this run, so other Knowns UI views follow the session. A seek back resets it. */
  run?: AgentRun;
  /** Lines of tool output shown before "+N lines". Default 4. */
  collapseAfter?: number;
  /** Height of the transcript in px, or "auto" to fit it; a number scrolls and follows the newest line. Default 440. */
  height?: number | "auto";
  /** Placeholder of the input. Default: the look's own ("Ask Codex to do anything"), else "Ask, or / for commands". */
  placeholder?: string;
  className?: string;
  style?: CSSProperties;
}

const PLAY = (
  <svg viewBox="0 0 16 16" aria-hidden fill="currentColor">
    <path d="M5 3.4v9.2a.6.6 0 0 0 .9.5l7.3-4.6a.6.6 0 0 0 0-1L5.9 2.9a.6.6 0 0 0-.9.5Z" />
  </svg>
);
const PAUSE = (
  <svg viewBox="0 0 16 16" aria-hidden fill="currentColor">
    <rect x="4" y="3" width="2.75" height="10" rx=".7" />
    <rect x="9.25" y="3" width="2.75" height="10" rx=".7" />
  </svg>
);
const AGAIN = (
  <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d="M2.75 8a5.25 5.25 0 1 0 1.6-3.8M2.75 2.75v2.5h2.5" />
  </svg>
);

function ToolBlock({ tool, collapseAfter, renderResult }: { tool: ToolView; collapseAfter: number; renderResult?: (tool: ToolView) => ReactNode }) {
  return (
    <CliToolCall
      tool={tool.tool}
      args={tool.target}
      state={tool.state}
      output={tool.output}
      streaming={tool.streaming}
      summary={tool.summary}
      error={tool.error}
      result={tool.result ?? renderResult?.(tool) ?? undefined}
      diff={tool.diff}
      permission={tool.permission}
      collapseAfter={collapseAfter}
    >
      {tool.children.length > 0 && tool.children.map((c) => <ToolBlock key={c.id} tool={c} collapseAfter={collapseAfter} renderResult={renderResult} />)}
    </CliToolCall>
  );
}

function BlockView({ block, collapseAfter, renderResult }: { block: Block; collapseAfter: number; renderResult?: (tool: ToolView) => ReactNode }) {
  switch (block.kind) {
    case "user":
      return <CliMessage role="user" text={block.text} />;
    case "say":
      return <CliMessage role="agent" text={block.text} streaming={block.streaming} />;
    case "note":
      return <CliMessage role="note" text={block.text} tone={block.tone} />;
    case "think":
      return <CliThinking elapsed={block.elapsed} done={block.done} text={block.text} />;
    case "tool":
      return <ToolBlock tool={block} collapseAfter={collapseAfter} renderResult={renderResult} />;
  }
}

function useControllable<T>(value: T | undefined, initial: () => T, onChange?: (v: T) => void): [T, (v: T) => void] {
  const [inner, setInner] = useState(initial);
  const current = value ?? inner;
  const set = (v: T) => {
    if (value === undefined) setInner(v);
    onChange?.(v);
  };
  return [current, set];
}

const keyOf = (e: AgentEvent) => `${e.type}:${"id" in e ? e.id : "actor" in e ? e.actor.id : ""}`;

/**
 * A coding agent's terminal session: replayed from a script, or still from a plain list of entries. Each replay frame
 * is worked out from the time alone, so a paused, sought or captured frame is always the same. The component shows;
 * your app supplies the session.
 */
/** The mode line's glyph. ⏵⏵ is drawn, since many mono fonts lack it; any other glyph prints as text. */
function ModeGlyph({ glyph }: { glyph: string }) {
  if (glyph !== "⏵⏵") return <>{glyph}</>;
  return (
    <svg aria-hidden viewBox="0 0 12 8" className="inline-block h-[0.7em] w-[1.05em] align-[-0.02em]" fill="currentColor">
      <path d="M0 0l5 4-5 4zM6 0l5 4-5 4z" />
    </svg>
  );
}

export function AgentCli({
  steps = NO_STEPS,
  entries,
  session,
  input,
  preset = "neutral",
  welcome,
  agentMark,
  time,
  defaultTime = 0,
  onTimeChange,
  playing: playingProp,
  onPlayingChange,
  autoPlay = false,
  speed: speedProp,
  defaultSpeed = 1,
  onSpeedChange,
  controls = true,
  onApprove,
  onSubmit,
  onCommand,
  commands = DEFAULT_COMMANDS,
  modes,
  onModeChange,
  statusSegments,
  renderResult,
  run,
  collapseAfter = 4,
  height = 440,
  placeholder,
  className,
  style,
}: AgentCliProps) {
  const skin = SKINS[preset];
  const still = steps.length === 0 && entries !== undefined;
  const [picks, setPicks] = useState<Record<string, PermissionChoice>>({});
  const gate = useMemo(() => gateOf(steps, picks), [steps, picks]);
  const end = Math.min(endOf(steps), gate.stop ?? Infinity);
  const [t, setT] = useControllable(time, () => (defaultTime === "end" ? endOf(steps) : defaultTime), onTimeChange);
  const [playing, setPlaying] = useControllable(playingProp, () => false, onPlayingChange);
  const [speed, setSpeed] = useControllable(speedProp, () => defaultSpeed, onSpeedChange);
  const stillSession = useMemo(() => (still ? stillView(entries ?? [], session) : null), [still, entries, session]);
  const replayed = useMemo(() => sessionAt(steps, t, picks), [steps, t, picks]);
  const view: SessionView = useMemo(
    () => (stillSession ? { ...stillSession, permission: stillSession.permission && !picks[stillSession.permission.id] ? stillSession.permission : undefined } : replayed),
    [stillSession, replayed, picks],
  );

  // The clock: rAF while playing, held at a prompt nobody answered, stopped at the end.
  const live = useRef({ t, end, hold: gate.hold, speed, setT, setPlaying });
  live.current = { t, end, hold: gate.hold, speed, setT, setPlaying };
  useEffect(() => {
    if (!playing) return;
    let last = performance.now();
    // One time base for both ends of dt: a rAF timestamp and performance.now() can disagree (a fake clock in a capture).
    let raf = requestAnimationFrame(function tick() {
      const now = performance.now();
      const c = live.current;
      const next = advanceClock(c.t, now - last, c.speed, c.end, c.hold);
      last = now;
      if (next !== c.t) {
        // Keep the new time here too: two frames can run before React renders, and the second must not lose the first.
        c.t = next;
        c.setT(next);
      }
      if (next >= c.end) return c.setPlaying(false);
      raf = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(raf);
  }, [playing]);

  // Autoplay: at mount or once in view; reduced motion jumps to the end instead.
  const root = useRef<HTMLElement>(null);
  const started = useRef(false);
  useEffect(() => {
    if (!autoPlay || started.current || still) return;
    const go = () => {
      if (started.current) return;
      started.current = true;
      if (prefersReducedMotion()) live.current.setT(live.current.end);
      else live.current.setPlaying(true);
    };
    if (autoPlay === true || typeof IntersectionObserver === "undefined") return go();
    const io = new IntersectionObserver((es) => es.some((e) => e.isIntersecting) && (go(), io.disconnect()), { threshold: 0.5 });
    if (root.current) io.observe(root.current);
    return () => io.disconnect();
  }, [autoPlay, still]);

  // Mirror into a run: emit what is new, or reset and replay after a seek back.
  const sent = useRef<string[]>([]);
  useEffect(() => {
    if (!run || still) return;
    const events = runEventsAt(steps, t, picks);
    const keys = events.map(keyOf);
    const prev = sent.current;
    const extends_ = prev.length <= keys.length && prev.every((k, i) => k === keys[i]);
    if (!extends_) run.emit({ type: "reset" });
    for (const e of events.slice(extends_ ? prev.length : 0)) run.emit(e);
    sent.current = keys;
  }, [run, still, steps, t, picks]);

  // Screen readers hear finished answers, tool calls ending and prompts that need them; never characters.
  const seen = useRef<SessionView | null>(null);
  const [message, setMessage] = useState("");
  useEffect(() => {
    const said = announce(seen.current, view);
    seen.current = view;
    if (said) setMessage(said);
  }, [view]);

  // The transcript follows the newest line unless the reader scrolled up.
  const scroller = useRef<HTMLDivElement>(null);
  const stick = useRef(true);
  useLayoutEffect(() => {
    const el = scroller.current;
    if (el && stick.current) el.scrollTop = el.scrollHeight;
  });

  const replaying = steps.length > 0 && t < end && !view.stopped;
  const focusInside = () => typeof document !== "undefined" && !!root.current?.contains(document.activeElement);

  const pick = (choice: PermissionChoice) => {
    const p = view.permission;
    if (!p) return;
    setPicks((s) => ({ ...s, [p.id]: choice }));
    onApprove?.(p.id, choice);
    if (choice !== "deny" && t < endOf(steps)) setPlaying(true);
  };
  // Scripted picks count as answers too, once they land.
  const reported = useRef(new Set<string>());
  useEffect(() => {
    if (!onApprove || still) return;
    const walk = (bs: Block[]): void =>
      bs.forEach((b) => {
        if (b.kind !== "tool") return;
        if (b.permission && !picks[b.id] && !reported.current.has(b.id)) {
          reported.current.add(b.id);
          onApprove(b.id, b.permission);
        }
        walk(b.children);
      });
    walk(view.blocks);
  }, [view, picks, onApprove, still]);

  const ended = steps.length > 0 && t >= end;
  // Logos label who is running in the looks named after agents that have one; the others get the plain glyph.
  const mark = agentMark ?? (view.agent && !TEXT_ONLY.has(preset) ? modelIcon(view.agent) : undefined) ?? TERMINAL_GLYPH;
  const caretOn = playing ? Math.floor(t / 530) % 2 === 0 : true;
  // hermes-like leads with its own run line: the model, context, a meter, time so far and the folder.
  const lead =
    preset === "hermes-like"
      ? [
          { id: "model", label: `☤ ${view.model ?? "unknown"}`, tone: "model" as const },
          { id: "ctx", label: `ctx ${view.tokens ? formatTokens(view.tokens) : "--"}` },
          { id: "meter", label: "[░░░░░░░░░░] --" },
          { id: "time", label: `${Math.floor(t / 1000)}s` },
          ...(view.cwd ? [{ id: "cwd", label: view.cwd, wide: true }] : []),
        ]
      : undefined;
  const segments = lead
    ? typeof statusSegments === "function"
      ? statusSegments(view, lead)
      : (statusSegments ?? lead)
    : segmentsFor(statusSegments, view, { badge: skin.status === "bar", cwd: skin.header === "card", legend: skin.inputLegend, mode: !skin.modeGlyph && skin.input !== "rail" });
  const typing = replaying ? view.typing : undefined;
  const auto = height === "auto";

  return (
    <div className={cn("flex min-w-0 flex-col gap-2.5", className)} style={style}>
      <MotionStyle />
      <CliFrame
        ref={root}
        preset={preset}
        agent={view.agent}
        model={view.model}
        cwd={view.cwd}
        mark={mark}
        meta={view.tokens ? `${formatTokens(view.tokens)} tokens` : undefined}
        welcome={welcome}
        time={t}
        label={view.agent ? `${view.agent} session` : "Agent session"}
      >
        <div
          ref={scroller}
          onScroll={(e) => {
            const el = e.currentTarget;
            stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 24;
          }}
          tabIndex={auto ? undefined : 0}
          aria-label="Transcript"
          className={cn("flex flex-col gap-2.5 px-3 py-3 @[34rem]:px-4", !auto && "overflow-y-auto", focusRing, "focus-visible:outline-offset-[-2px]")}
          style={auto ? undefined : { height }}
        >
          {view.blocks.length === 0 && !view.typing && <p className="m-0 text-[var(--cli-muted)]">{steps.length ? "Press play to replay the session." : "Nothing here yet."}</p>}
          {view.blocks.map((b) => (
            <BlockView key={`${b.kind}:${b.id}`} block={b} collapseAfter={collapseAfter} renderResult={renderResult} />
          ))}
          {view.busy && view.busySince !== undefined && <CliWorking elapsed={t - view.busySince} />}
        </div>

        {view.todos.length > 0 && (
          <div className="border-t border-[var(--cli-border)] px-3 py-2 @[34rem]:px-4">
            <CliTodos items={view.todos} />
          </div>
        )}

        <div className={cn("flex flex-col gap-1.5 px-3 pt-2.5 @[34rem]:px-4", skin.status === "bar" ? "pb-0" : "pb-2", skin.input !== "surface" && skin.input !== "rail" && "border-t border-[var(--cli-border)]", skin.input === "rules" && "border-t-0")}>
          {view.permission ? (
            <CliPermission
              key={view.permission.id}
              id={view.permission.id}
              tool={view.permission.tool}
              title={view.permission.title}
              detail={view.permission.detail}
              pressed={view.permission.pressed}
              onPick={pick}
              autoFocus={focusInside()}
            />
          ) : (
            <CliPrompt
              key={replaying ? "replay" : "live"}
              value={replaying ? (typing ?? "") : still && input !== undefined ? input : undefined}
              readOnly={replaying || (still && input !== undefined)}
              caret={replaying && view.typing !== undefined && caretOn}
              placeholder={ended ? "Replay ended" : (placeholder ?? skin.words.placeholder?.(view.agent ?? "") ?? "Ask, or / for commands")}
              onSubmit={onSubmit}
              onCommand={onCommand}
              commands={commands}
              model={view.model}
              mode={view.mode}
              modes={modes}
              onModeChange={onModeChange}
            />
          )}
          <CliStatus
            segments={segments}
            hints={
              view.permission ? (
                "answer the prompt to go on"
              ) : skin.modeGlyph && view.mode ? (
                <>
                  <span className="text-[var(--cli-accent)]">
                    <ModeGlyph glyph={skin.modeGlyph} /> {view.mode} on
                  </span>
                  {" (shift+tab to cycle)"}
                </>
              ) : undefined
            }
          />
        </div>
        <span role="status" aria-live="polite" className="sr-only">
          {message}
        </span>
      </CliFrame>

      {controls && steps.length > 0 && (
        <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-2">
          <Button
            size="sm"
            variant="secondary"
            aria-label={ended ? "Replay from the start" : playing ? "Pause" : "Play"}
            icon={ended ? AGAIN : playing ? PAUSE : PLAY}
            onClick={() => {
              if (ended) {
                setPicks({});
                reported.current.clear();
                setT(0);
                setPlaying(true);
              } else setPlaying(!playing);
            }}
          />
          <Slider
            size="sm"
            min={0}
            max={Math.max(1, endOf(steps))}
            step={100}
            largeStep={2000}
            value={Math.min(t, endOf(steps))}
            onValueChange={(v) => setT(Math.min(v, end))}
            hideValue
            aria-label="Replay position"
            formatValue={formatClock}
            className="min-w-[8rem] flex-1"
          />
          <span className="flex-none font-mono text-[12px] text-muted-foreground tabular-nums">
            {formatClock(t)} / {formatClock(endOf(steps))}
          </span>
          <SegmentedControl
            size="sm"
            aria-label="Replay speed"
            value={String(speed)}
            onValueChange={(v) => setSpeed(Number(v))}
            options={SPEEDS.map((s) => ({ value: String(s), label: `${s}x` }))}
          />
          {gate.hold !== undefined && t >= gate.hold && <span className="basis-full text-[12.5px] text-muted-foreground">Waiting for your answer to the prompt above.</span>}
        </div>
      )}
    </div>
  );
}

const NO_STEPS: ScriptStep[] = [];
const TEXT_ONLY = new Set<AgentCliPreset>(["grok-like", "opencode-like"]);

export default AgentCli;
