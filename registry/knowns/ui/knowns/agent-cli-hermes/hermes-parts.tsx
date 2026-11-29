"use client";
/** @registry part-of="agent-cli-hermes" */
/** The parts of the hermes-like look that are the shared grammar in this look: each fixes its preset, so it reads as the hermes-like look inside a HermesSession or on its own. */

import { CliDiff, CliMessage, CliPermission, CliPrompt, CliStatus, CliThinking, CliTodos, CliToolCall, type CliDiffProps, type CliMessageProps, type CliPermissionProps, type CliPromptProps, type CliStatusProps, type CliThinkingProps, type CliTodosProps, type CliToolCallProps } from "../agent-cli-core/agent-cli-core";
import { HermesSlashMenu } from "./hermes-slash-menu";

/** A line of the conversation. The same as <CliMessage preset="hermes-like" />. */
export function HermesMessage(props: Omit<CliMessageProps, "preset">) {
  return <CliMessage {...props} preset="hermes-like" />;
}

/** The thinking line. The same as <CliThinking preset="hermes-like" />. */
export function HermesThinking(props: Omit<CliThinkingProps, "preset">) {
  return <CliThinking {...props} preset="hermes-like" />;
}

/** A tool row: a dot, the name and the target. The same as <CliToolCall preset="hermes-like" />. */
export function HermesTool(props: Omit<CliToolCallProps, "preset">) {
  return <CliToolCall {...props} preset="hermes-like" />;
}

/** A change as numbered, tinted rows in a frame. The same as <CliDiff preset="hermes-like" />. */
export function HermesDiff(props: Omit<CliDiffProps, "preset">) {
  return <CliDiff {...props} preset="hermes-like" />;
}

/** The todo list. The same as <CliTodos preset="hermes-like" />. */
export function HermesTodos(props: Omit<CliTodosProps, "preset">) {
  return <CliTodos {...props} preset="hermes-like" />;
}

/** The approval panel. The same as <CliPermission preset="hermes-like" />. */
export function HermesApproval(props: Omit<CliPermissionProps, "preset">) {
  return <CliPermission {...props} preset="hermes-like" />;
}

/** The input between two rules. With the HermesSlashMenu; otherwise <CliPrompt preset="hermes-like" />. */
export function HermesPrompt(props: Omit<CliPromptProps, "preset">) {
  return <CliPrompt menu={HermesSlashMenu} {...props} preset="hermes-like" />;
}

/** The status line: model, context, a bar, time and folder. The same as <CliStatus preset="hermes-like" />. */
export function HermesStatus(props: Omit<CliStatusProps, "preset">) {
  return <CliStatus {...props} preset="hermes-like" />;
}
