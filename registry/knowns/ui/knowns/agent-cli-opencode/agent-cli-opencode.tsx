"use client";
/** @registry name="agent-cli-opencode" type="ui" title="Opencode-like CLI" description="The opencode-like look of Agent CLI as its own parts (OpencodeHeader, OpencodeMessage, OpencodeThinking, OpencodeTool, OpencodeDiff, OpencodeTodos, OpencodePermission, OpencodePrompt, OpencodeStatus) Each part fixes its look, so it reads the same inside OpencodeSession (agent-cli-opencode-session) or on its own." */
/** Opencode: the header, the parts and the session of the opencode-like look. */

export { OpencodeHeader } from "./opencode-header";
export * from "./opencode-parts";
