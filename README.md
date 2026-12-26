<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset=".github/assets/logo-white.png">
  <img alt="Knowns UI" src=".github/assets/logo-black.png" width="64" height="64">
</picture>

# Knowns UI

**The UI kit for AI products.**<br>
Every screen your AI product needs: agent views and chat, app screens, marketing sections and backgrounds. React and Tailwind, copied into your repo with the shadcn CLI.

<sub>React 19 · Tailwind CSS v4 · shadcn registry · MIT</sub>

[Docs](https://knowns-ui.com/docs/introduction) · [Components](https://knowns-ui.com/components) · [Blocks](https://knowns-ui.com/blocks) · [Skills](https://knowns-ui.com/skills) · [Motion](https://knowns-ui.com/motion) · [Changelog](https://knowns-ui.com/changelog) · [Pricing](https://knowns-ui.com/pricing)

239 components and blocks · 29 skills · MIT

</div>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset=".github/assets/hero-dark.webp">
  <source media="(prefers-color-scheme: light)" srcset=".github/assets/hero-light.webp">
  <img alt="Agent Graph: a live call graph beside a run budget and a tool call summary" src=".github/assets/hero-light.webp" width="100%">
</picture>

## Why Knowns UI

- **One run store, every view.** Feed agent events into one run; the graph, lanes, traces, approvals and chat all read it and stay in sync.
- **You own the source.** It is a [shadcn registry](https://ui.shadcn.com/docs/registry), not a package: the CLI copies each component into your project. Tailwind CSS v4 and the shadcn/ui theme tokens.
- **AI-ready.** `npx knowns-ui@latest skill` installs an agent skill with the kit's visual rules, and the MCP server and plain-text docs let Claude Code, Cursor and VS Code find, read and install components for you.
- **Motion with a system.** One shared token scale, spring presets, causal staggers and reduced-motion parity, with runtime helpers and static checkers across the motion skills.
- **Accessible by default.** Visible focus, keyboard-first overlays, labelled controls, 24px targets and no motion that ignores `prefers-reduced-motion`.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset=".github/assets/demo-dark.gif">
  <source media="(prefers-color-scheme: light)" srcset=".github/assets/demo-light.gif">
  <img alt="Agent UI pattern: a streamed tool call, an approval gate and a keyboard-first replay" src=".github/assets/demo-light.gif" width="100%">
</picture>

<sub><i>Agent UI patterns: a streamed tool call, an approval gate and a keyboard-first replay.</i></sub>

## Quick example

```tsx
import { createAgentRun } from "@/lib/knowns/run";
import { AgentGraph } from "@/components/ui/knowns/agent-graph/agent-graph";

const run = createAgentRun();
run.emit({ type: "actor", actor: { id: "lead", type: "agent", label: "Orchestrator", root: true } });
run.emit({ type: "actor", actor: { id: "web", type: "tool", label: "Web search" } });
run.emit({ type: "span.start", id: "s1", from: "lead", to: "web", summary: "find launch checklists" });

export default function Run() {
  return <AgentGraph run={run} />;
}
```

Events can come from your own code, a replay, or an adapter for your agent SDK. Every view takes `run={run}`.

## How it works

1. Emit agent events into a run with `createAgentRun()`.
2. Point any view at the same run: graph, lanes, trace waterfall, approvals, chat, tool cards or a dashboard.
3. Copy the components into your repo with the CLI and edit them like your own code.

## Install

Requires React 19, Tailwind CSS v4 and a shadcn `components.json` (run `npx shadcn@latest init` if you have none).

```bash
npx knowns-ui@latest add agent-graph
```

Knowns UI is in the shadcn registry index, so the shadcn CLI takes the namespace too:

```bash
npx shadcn@latest add @knowns-ui/agent-graph
```

Or point it at the item's JSON directly:

```bash
npx shadcn@latest add https://ui.knowns.dev/r/agent-graph.json
```

Registry dependencies (the core types, the run store, icons) come along automatically.

## What's in Free

239 components and blocks (296 registry items with their dependencies), MIT licensed. Newest first:

- **Agent views (17):** Agent CLI, Agent Cursors, Agent Plan, Agent Loader, Agent Lanes, Tool Call Card, Trace Waterfall, JSON Inspector, Agent Graph, Approval Prompt, Call Overlay, Live Activity, and 5 more.
- **Chat (11):** Ghost Prompt Input, Clarify Choice, File Result, Citation Fly, Magnet Chips, Chat Composer, Thinking State, Conversation List, AI Answer, Message Actions, Ghost Text.
- **Components (99):** Invitations, Locked Action, Bottom Nav, Copy Tile, Floating Scroller, Grain Gradient, Slider, AI Autofill Field, ASCII Motion Card, Theme Morph Toggle, Resolve Entrance, Card Input, and 87 more.
- **Blocks (77):** Currency Summary, Onboarding Steps, Reading Comfort, Agent Playground, Transfer Modal, Weather Card, Footer Bento, Inline Object Headline, Shelfmark Decision Catalogue Landing, Typed Search Demo, Use Case Rail, Funnel Chart, and 65 more.
- **Motion and illustrations (35):** Dither Gradient, Water Caustics, Window Blinds, ASCII Field, Contours, Dither Wave, Dot Ripple, Halftone Drift, Context Memory, Rain Field, Dot Spotlight, Signal Lines, and 23 more.

Browse them all, with live examples and the install command for each: [Components](https://knowns-ui.com/components) · [Blocks](https://knowns-ui.com/blocks).

## Featured components and blocks

<table>
  <tr>
    <td width="33.33%"><img alt="Approval Prompt: a plan, tool calls and an agent waiting for a $1,240 payment approval" src=".github/assets/feature-approval.webp" width="100%"><br><sub><b><a href="https://knowns-ui.com/docs/approval-prompt">Approval Prompt</a></b> · human-in-the-loop gate with plan and tool calls</sub></td>
    <td width="33.33%"><img alt="Trace Waterfall: nine agent calls on a zoomable timeline" src=".github/assets/feature-trace.webp" width="100%"><br><sub><b><a href="https://knowns-ui.com/docs/trace-waterfall">Trace Waterfall</a></b> · every call on a zoomable timeline</sub></td>
    <td width="33.33%"><img alt="Area Trend Card: agent runs by day with a stacked trend chart" src=".github/assets/feature-area-trend.gif" width="100%"><br><sub><b><a href="https://knowns-ui.com/docs/area-trend-card">Area Trend Card</a></b> · stacked trend chart with totals and deltas</sub></td>
  </tr>
</table>

Browse every component with a live demo: [Components](https://knowns-ui.com/components) · [Blocks](https://knowns-ui.com/blocks).

## Motion

Motion in Knowns UI is a small system, not a pile of one-off transitions: one shared duration and easing scale, named spring presets, causal staggers, direct-manipulation physics and reduced-motion parity. Every rule has a runtime helper and a static checker in the skills below, so timing holds across components and blocks.

<img alt="Motion tokens: a projects menu switching between token timing and the sluggish default" src=".github/assets/motion-tokens.gif" width="100%">

<sub><b>Motion tokens</b> · 120 / 180 / 280 / 420ms, exits faster than enters</sub>

The [Motion Library](https://knowns-ui.com/motion) collects reference clips with framework build prompts (React, SwiftUI, React Native, HTML/CSS), keyframes and HD video. Browsing and previewing are free with 5 prompt copies a day. The Motion plan unlocks unlimited prompt copies and 2,000 MCP calls an hour, and [Pro](https://knowns-ui.com/pricing) adds every Pro component and block.

Browse motion clips and skills: [Motion](https://knowns-ui.com/motion) · [Motion Tokens skill](https://knowns-ui.com/skills/motion-tokens) · [Motion Choreography skill](https://knowns-ui.com/skills/motion-choreography).

## Skills for your coding agent

29 free skills: 16 executable packages with runtimes, CSS and CLI checkers, plus 13 SKILL.md playbooks.

```bash
npx knowns-ui@latest skill                  # install the main kit skill
npx knowns-ui@latest skill list             # list every skill
npx knowns-ui@latest skill add all          # install them all
npx knowns-ui@latest skill add alignment accessibility animation-perf
```

Or install one through the skills CLI:

```bash
npx skills add knowns-dev/knowns-ui --skill knu-motion-tokens
```

**Executable packages (16):** `accessibility`, `agent-ui-patterns`, `alignment`, `animation-perf`, `component-video`, `data-presentation`, `drag-selection`, `editor-interactions`, `gpu-scroll-perf`, `loading-states`, `motion-choreography`, `pointer-intent`, `responsive`, `route-motion`, `split-panes`, `surface-theming`.

**Playbooks (13):** `ai-feedback-states`, `knowns-ui-cli`, `clip-to-code`, `gesture-springs`, `kinetic-typography`, `motion-accessibility`, `motion-audit`, `motion-direction`, `motion-tokens`, `native-motion`, `style-language`, `tactile-controls`, `view-choreography`.

Browse live previews, install commands and `.skill` bundles: [Skills Hub](https://knowns-ui.com/skills).

## Pro

[Knowns UI Pro](https://knowns-ui.com/pricing) adds, on the same run store:

- **AI whiteboard:** a board a person and an AI work on together. Ask a question on the board and the AI cursor builds linked guide panels beside it (Explain, Answer, Hint, Steps).
- **AI CMS:** a content table, a post editor with AI help, an SEO panel, a media library with search by description, and an editorial desk.
- **Agent screens:** an agent inbox for human-in-the-loop work, an Agent Ops dashboard, run overviews and traces, workflow and node graph editors.
- **Blocks:** chart morph, testimonials with faces, a Chat App screen, a Kanban board, the Agent Globe, page headers, task detail and pricing sections.
- **SDK adapters:** turn the Claude Agent SDK, the Vercel AI SDK or the OpenAI Agents SDK stream into run events, server to browser.
- **More motion:** animated illustrations, backgrounds and text animations.
- **Semantic docs search** in the MCP server, and Pro updates for life.

## Using with AI

Connect the Knowns UI MCP server at `https://knowns-ui.com/mcp`: `list_skills` and `get_skill` load any skill in-session, `search_components` and `get_component` find and install components, and `search_docs` answers questions from the docs. Plain-text docs live at https://knowns-ui.com/llms.txt, and each component has a JSON endpoint at https://ui.knowns.dev/r/<name>.json. Setup for Claude Code, Cursor, VS Code and Codex: https://knowns-ui.com/docs/ai-and-mcp

## Contributing

Issues and pull requests are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md) for how changes flow back into a release.

- [Issues](https://github.com/knowns-dev/knowns-ui/issues): bugs, accessibility problems and rough edges in any component.
- [Pull requests](https://github.com/knowns-dev/knowns-ui/pulls): focused changes, ported into the next release.
- [Changelog](https://knowns-ui.com/changelog): every release, with what shipped and what changed.

## Star history

<a href="https://star-history.com/#knowns-dev/knowns-ui&Date">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://api.star-history.com/svg?repos=knowns-dev/knowns-ui&type=Date&theme=dark">
    <source media="(prefers-color-scheme: light)" srcset="https://api.star-history.com/svg?repos=knowns-dev/knowns-ui&type=Date">
    <img alt="Star history of knowns-dev/knowns-ui" src="https://api.star-history.com/svg?repos=knowns-dev/knowns-ui&type=Date" width="100%">
  </picture>
</a>

## Develop

```bash
bun run build   # shadcn build: registry.json to public/r
bun run check   # installs every item into a fresh Next.js app and type-checks it
```

## License

MIT for the code. See [LICENSE](LICENSE).

## Trademarks

The model and tool logos in `registry/knowns/lib/knowns/icons` are trademarks of their owners. They are not covered by the MIT license, are here only to identify those products, and may not be used commercially or to suggest endorsement.

The sign-in provider marks (the `social-button` item, `social-icons.data.ts`) are also trademarks of their owners. They may be used, in commercial apps too, only to identify the provider, for example on a sign-in button, and only by following that provider's brand guidelines. They do not suggest endorsement. Sources and terms for all of them: [LICENSES.md](registry/knowns/lib/knowns/icons/LICENSES.md).
