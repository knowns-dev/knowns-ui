/** @registry name="agent-cli-core" type="ui" files="THIRD_PARTY_NOTICES.md" title="Agent CLI Core" description="What every agent CLI harness shares: the eight looks (skins and tokens), the look context and surface, the script and still-session model, the line diff, and the marks and character art the headers open with." */
/**
 * The shared core of the agent CLI harnesses. Each harness folder (claude, codex, grok, ...) builds its parts on
 * this, and agent-cli composes them into a replayed session.
 */

export * from "./agent-cli-skins";
export * from "./agent-cli-utils";
export * from "./agent-cli-diff";
export * from "./agent-cli-look";
export * from "./agent-cli-art";
export * from "./agent-cli-header";
export * from "./agent-cli-grammar";
export * from "./agent-cli-frame";
