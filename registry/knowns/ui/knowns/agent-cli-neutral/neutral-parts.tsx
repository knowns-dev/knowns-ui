"use client";
/** @registry part-of="agent-cli-neutral" */
/** The parts of the neutral look that are the shared grammar in this look: each fixes its preset, so it reads as the neutral look inside a NeutralSession or on its own. */

import { CliDiff, CliSlashMenu, type CliSlashMenuProps, CliMessage, CliPermission, CliPrompt, CliStatus, CliThinking, CliTodos, CliToolCall, CliWorking, type CliDiffProps, type CliMessageProps, type CliPermissionProps, type CliPromptProps, type CliStatusProps, type CliThinkingProps, type CliTodosProps, type CliToolCallProps, type CliWorkingProps } from "../agent-cli-core/agent-cli-core";

/** A line of the conversation. The same as <CliMessage preset="neutral" />. */
export function NeutralMessage(props: Omit<CliMessageProps, "preset">) {
  return <CliMessage {...props} preset="neutral" />;
}

/** The thinking line. The same as <CliThinking preset="neutral" />. */
export function NeutralThinking(props: Omit<CliThinkingProps, "preset">) {
  return <CliThinking {...props} preset="neutral" />;
}

/** The busy line. The same as <CliWorking preset="neutral" />. */
export function NeutralWorking(props: Omit<CliWorkingProps, "preset">) {
  return <CliWorking {...props} preset="neutral" />;
}

/** A tool call: its row, output, diff and result. The same as <CliToolCall preset="neutral" />. */
export function NeutralToolCall(props: Omit<CliToolCallProps, "preset">) {
  return <CliToolCall {...props} preset="neutral" />;
}

/** A change in a bordered box. The same as <CliDiff preset="neutral" />. */
export function NeutralDiff(props: Omit<CliDiffProps, "preset">) {
  return <CliDiff {...props} preset="neutral" />;
}

/** The todo checklist. The same as <CliTodos preset="neutral" />. */
export function NeutralTodos(props: Omit<CliTodosProps, "preset">) {
  return <CliTodos {...props} preset="neutral" />;
}

/** The permission box. The same as <CliPermission preset="neutral" />. */
export function NeutralPermission(props: Omit<CliPermissionProps, "preset">) {
  return <CliPermission {...props} preset="neutral" />;
}

/** The input. The same as <CliPrompt preset="neutral" />. */
export function NeutralPrompt(props: Omit<CliPromptProps, "preset">) {
  return <CliPrompt {...props} preset="neutral" />;
}

/** The status line. The same as <CliStatus preset="neutral" />. */
export function NeutralStatus(props: Omit<CliStatusProps, "preset">) {
  return <CliStatus {...props} preset="neutral" />;
}
/** The slash menu. The same as <CliSlashMenu preset="neutral" />. */
export function NeutralSlashMenu(props: Omit<CliSlashMenuProps, "preset">) {
  return <CliSlashMenu {...props} preset="neutral" />;
}
