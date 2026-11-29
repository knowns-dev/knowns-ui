"use client";
/** @registry part-of="agent-cli-grok" */
/** The parts of the grok-like look that are the shared grammar in this look: each fixes its preset, so it reads as the grok-like look inside a GrokSession or on its own. */

import { CliDiff, CliMessage, CliPermission, CliPrompt, CliToolCall, type CliDiffProps, type CliMessageProps, type CliPermissionProps, type CliPromptProps, type CliToolCallProps } from "../agent-cli-core/agent-cli-core";
import { GrokSlashMenu } from "./grok-slash-menu";

/** A line of the conversation. The same as <CliMessage preset="grok-like" />. */
export function GrokMessage(props: Omit<CliMessageProps, "preset">) {
  return <CliMessage {...props} preset="grok-like" />;
}

/** A tool row: a quiet verb and a coloured target, a card while it runs. The same as <CliToolCall preset="grok-like" />. */
export function GrokTool(props: Omit<CliToolCallProps, "preset">) {
  return <CliToolCall {...props} preset="grok-like" />;
}

/** A change behind an edge line. The same as <CliDiff preset="grok-like" />. */
export function GrokDiff(props: Omit<CliDiffProps, "preset">) {
  return <CliDiff {...props} preset="grok-like" />;
}

/** The permission prompt: radios behind an edge line. The same as <CliPermission preset="grok-like" />. */
export function GrokPermission(props: Omit<CliPermissionProps, "preset">) {
  return <CliPermission {...props} preset="grok-like" />;
}

/** The input box with the model in its edge. With the GrokSlashMenu; otherwise <CliPrompt preset="grok-like" />. */
export function GrokPrompt(props: Omit<CliPromptProps, "preset">) {
  return <CliPrompt menu={GrokSlashMenu} {...props} preset="grok-like" />;
}
