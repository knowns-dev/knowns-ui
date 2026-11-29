"use client";
/** @registry part-of="agent-cli-pi" */
/** The parts of the pi-like look that are the shared grammar in this look: each fixes its preset, so it reads as the pi-like look inside a PiSession or on its own. */

import { CliDiff, CliMessage, CliPermission, CliPrompt, CliStatus, CliThinking, CliToolCall, type CliDiffProps, type CliMessageProps, type CliPermissionProps, type CliPromptProps, type CliStatusProps, type CliThinkingProps, type CliToolCallProps } from "../agent-cli-core/agent-cli-core";
import { PiSlashMenu } from "./pi-slash-menu";

/** A line of the conversation: the user's on a shaded row. The same as <CliMessage preset="pi-like" />. */
export function PiMessage(props: Omit<CliMessageProps, "preset">) {
  return <CliMessage {...props} preset="pi-like" />;
}

/** The thinking line. The same as <CliThinking preset="pi-like" />. */
export function PiThinking(props: Omit<CliThinkingProps, "preset">) {
  return <CliThinking {...props} preset="pi-like" />;
}

/** A tool block, tinted by its state. The same as <CliToolCall preset="pi-like" />. */
export function PiTool(props: Omit<CliToolCallProps, "preset">) {
  return <CliToolCall {...props} preset="pi-like" />;
}

/** A change as coloured rows. The same as <CliDiff preset="pi-like" />. */
export function PiDiff(props: Omit<CliDiffProps, "preset">) {
  return <CliDiff {...props} preset="pi-like" />;
}

/** The permission list. The same as <CliPermission preset="pi-like" />. */
export function PiPermission(props: Omit<CliPermissionProps, "preset">) {
  return <CliPermission {...props} preset="pi-like" />;
}

/** The input between two rules. With the PiSlashMenu; otherwise <CliPrompt preset="pi-like" />. */
export function PiPrompt(props: Omit<CliPromptProps, "preset">) {
  return <CliPrompt menu={PiSlashMenu} {...props} preset="pi-like" />;
}

/** The footer under the input. The same as <CliStatus preset="pi-like" />. */
export function PiStatus(props: Omit<CliStatusProps, "preset">) {
  return <CliStatus {...props} preset="pi-like" />;
}
