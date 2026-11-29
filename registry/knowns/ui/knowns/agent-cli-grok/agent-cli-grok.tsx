"use client";
/** @registry name="agent-cli-grok" type="ui" title="Grok-like CLI" description="The grok-like look of Agent CLI as its own parts (GrokHeader, GrokMessage, GrokThinking, GrokWorking, GrokTool, GrokDiff, GrokPermission, GrokPrompt) Each part fixes its look, so it reads the same inside GrokSession (agent-cli-grok-session) or on its own." */
/** Grok: the header, the parts and the session of the grok-like look. */

export { GrokHeader } from "./grok-header";
export * from "./grok-parts";
export { GrokSlashMenu } from "./grok-slash-menu";
export { GrokEvent, type GrokEventProps } from "./grok-event";
export { GrokStatus, type GrokStatusProps } from "./grok-status";
export { GrokThought, type GrokThoughtProps } from "./grok-thought";
export { GrokThinking, GrokWorking, type GrokWorkingProps } from "./grok-working";
