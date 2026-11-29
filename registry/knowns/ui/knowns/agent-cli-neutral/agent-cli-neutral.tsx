"use client";
/** @registry name="agent-cli-neutral" type="ui" title="Neutral CLI" description="The neutral look of Agent CLI as its own parts (NeutralHeader, NeutralMessage, NeutralThinking, NeutralWorking, NeutralToolCall, NeutralDiff, NeutralTodos, NeutralPermission, NeutralPrompt, NeutralStatus) Each part fixes its look, so it reads the same inside NeutralSession (agent-cli-neutral-session) or on its own." */
/** Neutral: the header, the parts and the session of the neutral look. */

export { NeutralHeader } from "./neutral-header";
export * from "./neutral-parts";
