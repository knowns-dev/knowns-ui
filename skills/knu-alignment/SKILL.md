---
name: knu-alignment
description: Measure live UI for shared edges, even gaps, on-scale spacing, ink centring, shared baselines, whole pixels, concentric radii, and optical weight, then fix the token or primitive behind each miss.
version: 1.0.0
metadata:
  updatedAt: "2026-12-23"
---

# Alignment

Out-of-line UI rarely comes from a big layout mistake. It comes from a title 2px right of its description, gaps of 8, 8 and 12px in one list, a nested card whose inner radius does not follow the outer one, or an icon centred on the line box instead of the label's cap height. Measure the rendered page, judge visual weight by eye, and fix the token or primitive behind the miss.

## 1. Measure the render, never the CSS

Open the page at the width it ships at, with a device scale factor of 2, in each theme and state you are checking. Read the spacing scale from the project's tokens first, then pass the rendered boxes to `measureAlignment()` or the helpers in `alignment.js`. A 1 to 4px miss is a finding: it reads as a mistake, while a 16px indent reads as intent.

## 2. Check the lines

- **Shared edge**: text, icons and controls that start a column share one x. A title 2px right of its description is `shared-edge`.
- **Even gaps**: repeated siblings sit at one gap. Gaps of 8, 8 and 12px are `even-gaps`. A gap at least twice the usual one is a deliberate group break.
- **On scale**: every padding, gap and margin is a step on the project's scale. A 6px padding on a 4px scale is `off-scale`. A 2px optical trim on an icon side is allowed.
- **Padding over gap**: a surface's padding is never smaller than the gap between its children on the axis that gap separates. A card at 8px padding around rows 16px apart is `padding-over-gap`. Tables and full-bleed lists are exempt.
- **Icon-side padding**: a button with a leading or trailing icon takes 2px less padding on the icon side, because the icon box carries its own empty edge. Equal padding around a leading icon is `icon-side-padding`.
- **Whole pixels**: boxes land on whole CSS pixels. Read both `transform` and `translate`; a dialog centred with `translate(-50%, -50%)` at a 301px width sits at x 489.5 and blurs 1px borders at 1x. Center with flex or grid, or use a known even size.

## 3. Check the centres and baselines

- **Ink centre**: text in a control centres on its cap height and baseline, not its line box. Ink sitting 2px low in a button is `ink-centre`; trim with `text-box: trim-both cap alphabetic` or balance the padding.
- **Icon with label**: an icon beside a label centres on the label's cap height, not the line box. An icon sitting 1px low is `icon-with-label`.
- **Shared baseline**: text of two sizes in one row shares a baseline. A 32px price centred beside a 14px unit, baselines 6px apart, is `shared-baseline`. Set `align-self: center` on any button in that row.
- **Wrapping rows top-align**: once text can wrap, the row top-aligns. An avatar centred beside a three-line name drifts to the middle line and is `top-when-wrapping`.
- **Optical glyph**: play icons, arrows and triangles carry their weight on one side. Centring the ink box makes them look shifted. Nudge the glyph 1px toward its light side and name the value, such as `--play-nudge: 1px`.

## 4. Radii and visual weight

- **Concentric radius**: a nested surface's radius is the outer radius minus the inset. A 16px panel inside a 16px card at 8px inset is `concentric-radius` and takes 8px. When the subtraction falls below 2px, the inner radius holds at 2px (`concentric-floor`).
- **Visual weight**: circles and triangles need roughly 10% more size than a square to read as equal. A 2px icon stroke beside 1.5px text stems is `visual-weight`.

## 5. Report with proof

Report each finding with the rule, the element, the measured numbers and a rectangle. Save a 2x screenshot and crop each candidate to confirm the pixels show the miss before reporting it. Drop any candidate the pixels do not show. Fix the token or primitive behind each finding, then measure again and report what cleared.

## What never happens

- Never reason from the CSS about where things should land.
- Never report a pixel miss without a measured rectangle and a confirmed crop.
- Never fix a single instance when the same miss exists on the shared primitive.
- Never use `translate(-50%, -50%)` for a box that can land on a half pixel.

## Included runtime & CLI checker

- `alignment.js`: zero-dependency ESM helpers (`concentricRadius`, `isOnScale`, `nearestStep`, `sharedEdge`, `evenGaps`, `centerOffset`, `wholePixelDelta`, `visualWeightSize`, `iconSidePadding`, `measureAlignment`).
- `alignment.css`: concentric radius, icon-side trim, ink trim and optical nudge utilities.
- `check-alignment.mjs`: run `node check-alignment.mjs ./src --strict` to catch off-scale spacing, fractional pixels, centre transforms, and radii under the 2px floor.
