"use client";
/** @registry part-of="agent-cli-opencode" */
/** The parts of the opencode-like look that are the shared grammar in this look: each fixes its preset, so it reads as the opencode-like look inside a OpencodeSession or on its own. */

import { CliDiff, CliSlashMenu, type CliSlashMenuProps, CliMessage, CliPermission, CliPrompt, CliStatus, CliThinking, CliTodos, CliToolCall, type CliDiffProps, type CliMessageProps, type CliPermissionProps, type CliPromptProps, type CliStatusProps, type CliThinkingProps, type CliTodosProps, type CliToolCallProps } from "../agent-cli-core/agent-cli-core";

/** A line of the conversation: the user's on an accent rail. The same as <CliMessage preset="opencode-like" />. */
export function OpencodeMessage(props: Omit<CliMessageProps, "preset">) {
  return <CliMessage {...props} preset="opencode-like" />;
}

/** The thinking line. The same as <CliThinking preset="opencode-like" />. */
export function OpencodeThinking(props: Omit<CliThinkingProps, "preset">) {
  return <CliThinking {...props} preset="opencode-like" />;
}

/** A tool row with its icon, a tinted panel when it has output. The same as <CliToolCall preset="opencode-like" />. */
export function OpencodeTool(props: Omit<CliToolCallProps, "preset">) {
  return <CliToolCall {...props} preset="opencode-like" />;
}

/** A change in a box with its path and counts. The same as <CliDiff preset="opencode-like" />. */
export function OpencodeDiff(props: Omit<CliDiffProps, "preset">) {
  return <CliDiff {...props} preset="opencode-like" />;
}

/** The todo list. The same as <CliTodos preset="opencode-like" />. */
export function OpencodeTodos(props: Omit<CliTodosProps, "preset">) {
  return <CliTodos {...props} preset="opencode-like" />;
}

/** The permission panel with the choices as chips. The same as <CliPermission preset="opencode-like" />. */
export function OpencodePermission(props: Omit<CliPermissionProps, "preset">) {
  return <CliPermission {...props} preset="opencode-like" />;
}

/** The input on an accent rail, mode and model under the text. The same as <CliPrompt preset="opencode-like" />. */
export function OpencodePrompt(props: Omit<CliPromptProps, "preset">) {
  return <CliPrompt {...props} preset="opencode-like" />;
}

/** The status line. The same as <CliStatus preset="opencode-like" />. */
export function OpencodeStatus(props: Omit<CliStatusProps, "preset">) {
  return <CliStatus {...props} preset="opencode-like" />;
}
/** The slash menu. The same as <CliSlashMenu preset="opencode-like" />. */
export function OpencodeSlashMenu(props: Omit<CliSlashMenuProps, "preset">) {
  return <CliSlashMenu {...props} preset="opencode-like" />;
}
