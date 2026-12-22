---
name: knu-agent-ui-patterns
description: Production AI agent UI architecture for smooth token streaming without scroll hijacking, progressive tool-call disclosure, human-in-the-loop approval gates, deterministic skeleton handoffs, retry states, and keyboard-first command rails. Use when building AI chat, coding agents, or autonomous workflows.
version: 1.0.0
metadata:
  updatedAt: "2026-12-22"
---

# Agent UI Patterns

AI agent interfaces run asynchronously, stream variable-rate chunks, call external tools, and pause for human approval. Good agent UI stays legible at 60fps, never fights the user's scroll wheel, discloses tool payloads progressively, and makes approval gates unmistakable and keyboard-first.

## 1. Smooth token streaming without scroll hijacking

Models deliver bursts of tokens unevenly (10 tokens in 5ms, then 120ms silence).

- Buffer incoming chunks through `createSmoothStream()` so text drains at a calm cadence without triggering full-tree React re-renders on every SSE packet.
- Never call `scrollIntoView()` unconditionally on every streamed chunk: if the user scrolled up to read earlier output, hijacking the viewport breaks reading flow.
- Use `createStickToBottom(container, { thresholdPx: 48 })` to auto-follow ONLY while the user is already near the bottom edge. The moment the user scrolls up, pause auto-follow and surface a subtle "Jump to latest" pill.
- Mark the streaming response region with `aria-live="polite"` and `aria-atomic="false"` so assistive tech announces updates without interrupting active reading.

## 2. Progressive tool-call disclosure

Tool calls carry verbose JSON arguments, stack traces, and raw responses. Dumping every payload inline buries the actual answer.

- Render a single compact summary row first: tool name, status glyph (`queued` -> `running` -> `done` | `failed`), and elapsed time via `formatToolDuration(ms)` in `tabular-nums`.
- Keep raw input/output folded behind a keyboard-accessible disclosure (`<details>` or `grid-template-rows: 0fr -> 1fr`) unless a step fails, in which case expand the concise error message automatically.

## 3. Human-in-the-loop approval gates

High-impact agent actions (shell execution, file deletion, billing mutations, external sends) require explicit human confirmation.

- Drive approval states through a deterministic state machine (`createApprovalGate()`): `pending` -> `approved` | `rejected` | `expired`.
- Prevent double-submission by locking transitions once resolved.
- Provide clear keyboard bindings (`Enter` / `Cmd+Enter` to approve when focused, `Esc` to reject) and a crisp focus ring (`.kn-ag-approval:focus-within`) so the gate stands out without flashing violently.
- Always show the exact command, diff, or parameters the user is approving before the action button.

## 4. Deterministic skeleton-to-content handoff

Avoid flashing a skeleton for 40ms on fast responses. Wait a short grace beat or hold a stable minimum height matching the real card layout so there is zero vertical jump when the first chunk lands.

## 5. Optimistic sends, retry states, and safe rendering

- Append the user's message immediately with a pending state, keep a 1-click **Retry** or **Edit & resend** affordance on network failure, and keep **Stop** clickable at frame 0.
- Never pass raw LLM markdown or tool output straight to `dangerouslySetInnerHTML` without an explicit sanitizer (such as DOMPurify or a structured AST renderer).

## 6. Keyboard-first command rails

Power users drive agent loops from the keyboard: `Cmd+K` / `/` for slash commands, `Esc` to cancel generation, `Up` in an empty composer to recall the last prompt, and single-key navigation across approval queues.

## What never happens

- Never call unguarded `scrollIntoView()` inside a streaming message effect or chunk loop.
- Never omit `aria-live="polite"` on live streaming output regions.
- Never inject raw LLM output with unsanitized `dangerouslySetInnerHTML`.
- Never blink a streaming caret without a `@media (prefers-reduced-motion: reduce)` steady fallback.

## Included runtime & CLI checker

- `agent-ui-patterns.js`: zero-dependency ESM runtime (`createSmoothStream`, `createStickToBottom`, `createApprovalGate`, `formatToolDuration`).
- `agent-ui-patterns.css`: streaming caret with reduced-motion fallback, stable scroll-anchor rules, and approval gate focus styles.
- `check-agent-ui-patterns.mjs`: run `node check-agent-ui-patterns.mjs ./src --strict` to catch unguarded streaming `scrollIntoView`, missing `aria-live="polite"`, raw `dangerouslySetInnerHTML`, and unguarded caret animations.
