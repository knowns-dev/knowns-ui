---
name: knu-ai-feedback-states
description: Thinking indicators, streaming text, reasoning disclosures, tool-call reveals, and morphing action buttons for AI apps. Use when building AI chat UI, agent dashboards, thinking states, streamed tokens, reasoning folds, tool call cards, or Run/Stop/Done buttons.
version: 1.0.0
metadata:
  updatedAt: "2026-12-22"
---

# AI Feedback States

AI interfaces update continuously and unpredictably. Good AI motion signals live progress calmly without jittering layout, replaying already-streamed words, or jarring the reader when a step completes.

## 1. Thinking and indeterminate progress

An idle animation is allowed **only** when it represents active progress.
- Keep thinking indicators quiet: a smooth linear shimmer band across the status label (`1.6s linear infinite`) or a calm opacity wave across 3 dots. Never bounce icons violently or pulse whole cards.
- Swap status labels ("Planning" -> "Searching docs" -> "Writing patch") with a `4px` upward settle (`--kn-dur`, `--kn-ease-out`), keeping opacity at `1` from frame 0 so the label never flashes blank.

## 2. Streaming text without replay or layout jumps

When tokens stream in chunks, fade in **only the newly arrived words** with a brief `3px` blur that clears as each word settles (`--kn-dur-slow`, `--kn-ease-out`). Remember how many words have already animated in React state adjusted during render so subsequent chunks never replay earlier words.

```css
@keyframes kn-word {
  from {
    opacity: 0;
    filter: blur(3px);
  }
}
.kn-word {
  display: inline;
  animation: kn-word var(--kn-dur-slow) var(--kn-ease-out) backwards;
}
```

- If a chunk delivers multiple words at once, stagger from the first new word at `14ms` to `35ms` per word, capped at `240ms` total spread.
- While the answer box grows during streaming, avoid abrupt jumps for citations or action bars below it: fold new rows in smoothly with `grid-template-rows`.

## 3. Reasoning disclosures and tool-call cards

- **Reasoning fold**: open with `grid-template-rows: 0fr -> 1fr` on `--kn-dur-glide` / `--kn-ease-glide`, close on `--kn-dur-fast` / `--kn-ease-out`. If auto-collapsing when the final answer starts, wait one beat (`~180ms`) so the transition feels intentional rather than glitchy.
- **Tool-call status icons**:
  - `pending -> running`: single subtle pulse (`scale(0.9 -> 1.1 -> 1)`, `--kn-dur`), then steady progress signal.
  - `running -> done`: ring pops (`--kn-dur`) and check stroke draws (`60ms` delay).
  - `running -> failed`: one damped horizontal shake (`-2.5px, 2px, -1px, 0`, `--kn-dur-slow`) as the X stroke draws.
- **Finished progress rows**: when a streamed upload or tool step finishes, do not yank its progress bar out on the exact frame status flips. Hold the bar for one beat, fade it, and fold its slot closed (`grid-template-rows: 1fr -> 0fr`, `--kn-dur-slow`) so sibling rows glide up cleanly. A row that mounts already finished renders no bar at all.

## 4. Streamed progress fills

A progress fill updated more frequently than `280ms` must use `--kn-ease-out` (never `--kn-ease-inout`). An `ease-in-out` curve restarts from zero velocity on every chunk, causing the bar to lag behind the percentage readout.

## 5. Morphing action buttons (Run -> Working -> Stop -> Done)

Keep one stable button element instead of swapping unmounted buttons:
- Keep icon slot fixed-width (`size-4`) and cross-swap the icon with `opacity` + subtle `scale(0.92 -> 1)` on `--kn-dur-fast`.
- Reserve or smoothly ease label width so neighboring toolbar buttons do not snap abruptly.
- Never block clicking **Stop** during an entry transition; cancellation is always frame-0 responsive.

## Avoid

- Re-animating the entire paragraph every time a new streamed chunk appends.
- Bouncing, spinning, or glowing borders on idle assistant messages.
- Unmounting progress bars instantly and causing a 1-frame vertical jump in the list below.

## Checklist

- [ ] Only newly appended words animate; earlier text stays rock-solid.
- [ ] Streamed fills use `--kn-ease-out` so they keep up with frequent updates.
- [ ] Reasoning and tool-call outputs fold via `grid-template-rows` with faster close than open.
- [ ] Stop / Cancel works immediately on frame 0 with zero transition lock.

> Tip: Connect the Knowns UI MCP server (`https://knowns-ui.com/mcp`) to call `search_components` or `get_skill` for production React components and live motion references.
