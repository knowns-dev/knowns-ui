---
name: knu-motion-direction
description: Decide what animates, why, and in what order before writing motion code: purpose, focal moment, motion thesis, material by meaning, and a removal pass. Use when planning motion for a page, feature, or component, or when an interface feels busy, flat, or over-animated.
version: 1.0.0
metadata:
  updatedAt: "2026-12-23"
---

# Motion Direction

Most weak motion is not badly eased. It is unasked for. Before writing a transition or opening a motion library, decide what should move, why, and what should stay still. This skill produces a short motion thesis you can hand to implementation.

## 1. Find the job

Inspect the existing motion language, interaction states, target devices and performance budget. Find only the places where motion would:

- acknowledge an action;
- make a state change or spatial relationship legible;
- preserve continuity through navigation or layout change;
- direct attention at a meaningful moment;
- embody the surface's character.

Ask only when a material constraint cannot be inferred. Do not animate a static area merely because it exists. Decoration without purpose is animation debt.

## 2. Set the motion thesis

Write a short plan before implementation:

- **Focal moment**: the one sequence or interaction that deserves authorship, if any.
- **Continuity**: the state, layout or navigation changes that need explanation.
- **Feedback**: the controls and outcomes that need acknowledgment.
- **Budget**: which effects may be expensive and how often they run.

The focal moment must come from this product and surface. A generic fade-and-rise, hover lift, parallax layer or scroll reveal is not a thesis.

## 3. Remove before adding

- Keyboard-driven and high-frequency surfaces (menus, focus moves, command palettes) get no movement. They may fade the surface itself at `120ms`, with no travel and no scale.
- Remove idle loops that are not a progress signal, entrances that replay on unchanged data, and decoration that survives only because nobody questioned it.
- If removing an animation loses meaning or authored character, keep it. If it loses only sparkle, delete it.
- Prefer deleting, then reducing, then fixing the easing before adding another effect.

## 4. Choose material by meaning

Transform and opacity are reliable foundations, not the whole palette. Choose properties for what the transition communicates:

- **Continuity and relationship**: shared-element motion, FLIP transforms, view transitions or deliberate spatial movement.
- **Focus and depth**: bounded blur, filter, backdrop, light or shadow changes.
- **Reveal and composition**: masks, clip paths, cropping or controlled occlusion.
- **Material and energy**: colour, gradient position, texture, distortion or shader effects when the surface and runtime support them.
- **State and feedback**: the smallest change that makes cause and result unmistakable.

Do not stack techniques for spectacle. One strong material idea, carried through the focal sequence and quiet supporting states, is usually enough. Sibling stagger is appropriate when a list appears as a list. Cap the total delay and never reinterpret every scrolled section as a staggered list.

## 5. Set timing, easing and order

Timing expresses distance and consequence. Use the canonical tokens instead of inventing values:

| Role | Token | Typical use |
| --- | --- | --- |
| Immediate feedback | `120ms` | press, hover, exit, high-frequency tick |
| Routine state change | `180ms` | popover, row enter, label swap |
| Larger on-screen change | `280ms` | dialog, sheet, fold, progress fill |
| Travel | `420ms` | FLIP morph, rolling counter, spatial glide |
| Rare confirm | `760ms` total | celebrated in two or three beats, never one tween |

Exit faster than entrance, usually about two thirds of the enter duration. Use `--kn-ease-out` for anything that enters, leaves, opens or closes, `--kn-ease-inout` for something already on screen that moves or resizes, and a paired glide spring for pointer opens, folds and layout glides. Use bounce or elastic curves only as a deliberate rare choice, never by reflex.

Choreography comes before keyframes:

- Order follows cause: the changed element leads and supporting parts follow.
- Overlap beats waiting by 20 to 40% of a beat, unless the next beat depends on the first arriving.
- Exit while siblings close the gap instead of unmounting and jumping the list.
- Keep persistent chrome still; only the region that changed moves.
- One entrance per container. A list may stagger; a scrolled section is not a list.

## 6. Hand off and verify

Hand the thesis to `knu-motion-choreography` and `knu-motion-tokens` for implementation. Keep content visible in the default state so a failed script never hides the page. Under `prefers-reduced-motion: reduce`, remove travel and spatial change while keeping feedback and the final state.

Verify on the target viewports in light and dark, once normally and once with reduced motion. Check the focal moment, its interruption, its exit and its repeated use. A review that only looks at one screenshot is not a review.

## Avoid

- A generic fade-and-rise, hover lift, parallax layer or scroll reveal as the thesis.
- Animating every section on scroll with the same entrance.
- Page-load choreography on a task surface where users came to work.
- Motion that blocks input or delays a result.
- More than one focal moment on one surface.
- Bounce or elastic easing by reflex.

## Checklist

- [ ] The purpose of every animation is written down in one sentence.
- [ ] One focal moment (or none) is named and it comes from this product and surface.
- [ ] Removal pass done: keyboard, high-frequency, idle loops and decoration cut.
- [ ] Material choice, duration token, easing and order are recorded before coding.
- [ ] Content stays visible without scripts and under reduced motion.
- [ ] Verified in normal and reduced motion, across target viewports and both themes.

> Tip: Connect the Knowns UI MCP server (`https://knowns-ui.com/mcp`) to call `search_components` or `get_skill` for production React components and live motion references.
