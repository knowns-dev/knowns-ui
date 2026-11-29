"use client";
/** @registry part-of="agent-cli" */
/**
 * The generic parts: CliFrame and CliHeader pick the harness header for their preset, so one API covers every look.
 * The rest of the grammar lives in agent-cli-core and each harness's own parts in agent-cli-<harness>.
 */

import type { ComponentType } from "react";
import {
  CliPrompt as CorePrompt,
  CliShell,
  CliThinking as CoreThinking,
  CliToolCall as CoreToolCall,
  CliWorking as CoreWorking,
  useCliLook,
  type AgentCliPreset,
  type CliFrameProps,
  type CliHeaderProps,
  type CliPromptProps,
  type CliSlashMenuProps,
  type CliThinkingProps,
  type CliToolCallProps,
  type CliWorkingProps,
  type HarnessHeaderProps,
} from "../agent-cli-core/agent-cli-core";
import { NeutralHeader, NeutralSlashMenu } from "../agent-cli-neutral/agent-cli-neutral";
import { ClaudeHeader, ClaudeSlashMenu } from "../agent-cli-claude/agent-cli-claude";
import { CodexExec, CodexHeader, CodexSlashMenu } from "../agent-cli-codex/agent-cli-codex";
import { GrokHeader, GrokSlashMenu, GrokThought, GrokWorking } from "../agent-cli-grok/agent-cli-grok";
import { OpencodeHeader, OpencodeSlashMenu } from "../agent-cli-opencode/agent-cli-opencode";
import { AntigravityHeader, AntigravitySlashMenu, AntigravityTool } from "../agent-cli-antigravity/agent-cli-antigravity";
import { HermesHeader, HermesSlashMenu } from "../agent-cli-hermes/agent-cli-hermes";
import { PiHeader, PiSlashMenu } from "../agent-cli-pi/agent-cli-pi";

// The all-in item: every harness's header, parts and session from one import.
export * from "../agent-cli-neutral/agent-cli-neutral";
export * from "../agent-cli-claude/agent-cli-claude";
export * from "../agent-cli-codex/agent-cli-codex";
export * from "../agent-cli-grok/agent-cli-grok";
export * from "../agent-cli-opencode/agent-cli-opencode";
export * from "../agent-cli-antigravity/agent-cli-antigravity";
export * from "../agent-cli-hermes/agent-cli-hermes";
export * from "../agent-cli-pi/agent-cli-pi";
export { NeutralSession } from "../agent-cli-neutral/neutral-session";
export { ClaudeSession } from "../agent-cli-claude/claude-session";
export { CodexSession } from "../agent-cli-codex/codex-session";
export { GrokSession } from "../agent-cli-grok/grok-session";
export { OpencodeSession } from "../agent-cli-opencode/opencode-session";
export { AntigravitySession } from "../agent-cli-antigravity/antigravity-session";
export { HermesSession } from "../agent-cli-hermes/hermes-session";
export { PiSession } from "../agent-cli-pi/pi-session";
export {
  CliDiff,
  CliSlashMenu,
  SlashOptions,
  type CliSlashMenuProps,
  type SlashOptionsProps,
  CliMessage,
  CliPermission,
  CliStatus,
  CliTodos,
  type CliWorkingProps,
  type CliDiffProps,
  type CliFrameProps,
  type CliShellProps,
  type HarnessSessionProps,
  CliShell,
  type CliHeaderProps,
  type CliMessageProps,
  type CliPermissionProps,
  type CliPromptProps,
  type CliStatusProps,
  type CliThinkingProps,
  type CliTodosProps,
  type CliToolCallProps,
  type CliWelcome,
} from "../agent-cli-core/agent-cli-core";

/* ── Header and frame ───────────────────────────────────────────────────────────────────────────────────────────────────── */


const HEADERS: Record<AgentCliPreset, ComponentType<HarnessHeaderProps>> = {
  neutral: NeutralHeader,
  "claude-like": ClaudeHeader,
  "codex-like": CodexHeader,
  "grok-like": GrokHeader,
  "opencode-like": OpencodeHeader,
  "antigravity-like": AntigravityHeader,
  "hermes-like": HermesHeader,
  "pi-like": PiHeader,
};

/**
 * The top of the session in the look's grammar, as each CLI opens: a sprite and three lines (claude-like, a welcome box
 * when you pass a greeting, tips or news), >_ and a command list (codex-like), a launch card (grok-like), a half-block
 * mark and news rail (antigravity-like), a block wordmark (opencode-like), a toolset panel (hermes-like), a line of keys
 * (pi-like) or a one-line bar (neutral). It draws the named header for its look; used alone it draws its own surface.
 */
export function CliHeader({ preset, ...props }: CliHeaderProps) {
  const look = useCliLook(preset);
  const Header = HEADERS[look.preset];
  return <Header {...props} />;
}

/** The terminal itself: the look's surface and header. Everything inside follows its preset. */
export function CliFrame({ preset = "neutral", agent, model, cwd, mark, meta, welcome, ...shell }: CliFrameProps) {
  const name = agent ?? "Agent";
  return <CliShell {...shell} preset={preset} agent={name} header={<CliHeader agent={name} model={model} cwd={cwd} mark={mark} meta={meta} {...welcome} />} />;
}

/* ── Parts a harness draws its own way ────────────────────────────────────────────────────────────────────────── */

const MENUS: Record<AgentCliPreset, ComponentType<CliSlashMenuProps>> = {
  neutral: NeutralSlashMenu,
  "claude-like": ClaudeSlashMenu,
  "codex-like": CodexSlashMenu,
  "grok-like": GrokSlashMenu,
  "opencode-like": OpencodeSlashMenu,
  "antigravity-like": AntigravitySlashMenu,
  "hermes-like": HermesSlashMenu,
  "pi-like": PiSlashMenu,
};

/** The input: the look's prompt glyph and box, with the harness's own slash menu (ClaudeSlashMenu, PiSlashMenu, ...). */
export function CliPrompt(props: CliPromptProps) {
  const { preset } = useCliLook(props.preset);
  return <CorePrompt menu={MENUS[preset]} {...props} />;
}

/** One tool call in the look's grammar; the codex-like look draws CodexExec and the antigravity-like one AntigravityTool. */
export function CliToolCall(props: CliToolCallProps) {
  const { preset } = useCliLook(props.preset);
  if (preset === "codex-like") return <CodexExec {...props} />;
  if (preset === "antigravity-like") return <AntigravityTool {...props} expanded />;
  return <CoreToolCall {...props} />;
}

/** The agent thinking, then how long it thought; the grok-like look draws GrokThought. */
export function CliThinking(props: CliThinkingProps) {
  const { preset } = useCliLook(props.preset);
  if (preset === "grok-like") return <GrokThought elapsed={props.elapsed} streaming={!props.done} text={props.done ? props.text : undefined} />;
  return <CoreThinking {...props} />;
}

/** The busy line while a turn runs; the grok-like look draws GrokWorking. */
export function CliWorking(props: CliWorkingProps) {
  const { preset } = useCliLook(props.preset);
  if (preset === "grok-like") return <GrokWorking elapsed={props.elapsed} />;
  return <CoreWorking {...props} />;
}
