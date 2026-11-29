"use client";
/** @registry name="agent-cli-pi" type="ui" title="Pi-like CLI" description="The pi-like look of Agent CLI as its own parts (PiHeader, PiMessage, PiThinking, PiTool, PiDiff, PiPermission, PiPrompt, PiStatus) Each part fixes its look, so it reads the same inside PiSession (agent-cli-pi-session) or on its own." */
/** Pi: the header, the parts and the session of the pi-like look. */

export { PiHeader } from "./pi-header";
export * from "./pi-parts";
export { PiSlashMenu } from "./pi-slash-menu";
