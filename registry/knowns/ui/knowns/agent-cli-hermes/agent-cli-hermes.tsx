"use client";
/** @registry name="agent-cli-hermes" type="ui" title="Hermes-like CLI" description="The hermes-like look of Agent CLI as its own parts (HermesHeader, HermesMessage, HermesThinking, HermesTool, HermesDiff, HermesTodos, HermesApproval, HermesPrompt, HermesStatus) Each part fixes its look, so it reads the same inside HermesSession (agent-cli-hermes-session) or on its own." */
/** Hermes: the header, the parts and the session of the hermes-like look. */

export { HermesHeader } from "./hermes-header";
export * from "./hermes-parts";
export { HermesSlashMenu } from "./hermes-slash-menu";
