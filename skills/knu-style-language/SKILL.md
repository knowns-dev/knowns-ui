---
name: knu-style-language
description: Apply Knowns UI's 6 architectural data-kn-style languages (Ink, Dew, Toplight, Chamfer, Blueprint, Swiss) across every primitive via CSS tokens without forking component source. choosing or applying a Knowns UI design language, tuning data-kn-style presets, theming Button/Input/SegmentedControl/Badge/Card materials, or syncing Style Studio exports
version: 1.0.0
metadata:
  updatedAt: "2026-12-22"
---

## 1. The 6 canonical styles

Knowns UI styles live on a single CSS attribute (`data-kn-style`) plus shadcn/Tailwind v4 tokens. Never fork installed component TSX to restyle an app; configure tokens and `data-kn-style` in `globals.css`.

| Style | Mode | Base / Accent | Heading / Body | Radius (card / ctrl) | Motion (fast / base / slow) | Character |
| --- | --- | --- | --- | --- | --- | --- |
| `ink` | Dark | Neutral / Mono | Inter / Inter | `14px / 9px` | `120 / 180 / 280ms` | Quiet graphite depth; reserve colour for semantic icons and live signals. |
| `dew` | Light | Slate / Blue | Geist / Geist | `20px / 13px` | `160 / 230 / 340ms` | Tactile frosted glass-beads, specular top rims, cushion shadows, glossy CTAs. |
| `toplight` | Dark | Zinc / Violet | Geist / Geist | `14px / 9px` | `130 / 190 / 290ms` | Overhead studio key-light sheen on every panel, crisp top highlights. |
| `chamfer` | Light | Warm / Amber | Instrument Serif / Inter | `8px / 6px` | `155 / 230 / 350ms` | Warm limestone paper, crisp ink rules, tactile 2px bottom bevels, serif titles. |
| `blueprint` | Dark | Midnight / Cyan | JetBrains Mono / Geist | `8px / 6px` | `85 / 130 / 210ms` | Quiet 24px drafting grid, corner calibration ticks, monospace telemetry. |
| `swiss` | Light | Neutral / Mono | Space Grotesk / Inter | `2px / 2px` | `70 / 110 / 180ms` | Zero drop shadows, sharp 2px hairline geometry, monochrome clarity. |

## 2. Token contract (bridge into Knowns UI primitives)

Set these CSS variables on `:root` (light) and `.dark` (dark), and place `data-kn-style="<id>"` on `<html>` or the app root:

```css
:root {
  --kn-accent: #2563eb;
  --kn-accent-foreground: #ffffff;
  --kn-radius-control: 9px;
  --radius-2xl: 14px;
  --radius-xl: 14px;
  --radius-lg: 9px;
  --radius-md: 6px;
  --kn-dur-fast: 120ms;
  --kn-dur: 180ms;
  --kn-dur-slow: 280ms;
}
```

Always pair `--kn-accent` with `--kn-accent-foreground` so primary `Button`, `Badge`, and checked controls maintain WCAG AA contrast in both themes.

## 3. Material and icon discipline

1. **Primitive geometry propagation**: drive `Button`, `Input`, `SegmentedControl`, `Badge`, and `Card` radii from `--kn-radius-control` and `--radius-*` instead of rewriting component classes.
2. **Icon colouring**: pick one workspace mode and keep it consistent: `colored` (subtle semantic tint per domain), `muted` (quiet monochrome), or `mono` (high-contrast foreground).
3. **Motion personality**: tune `--kn-dur-fast`, `--kn-dur`, and `--kn-dur-slow` to match the style (snappy 70-85ms for Swiss/Blueprint, 155-160ms for Dew/Chamfer) while keeping `prefers-reduced-motion: reduce` intact.
4. **Live preview and export**: preview all 6 styles on real Free and Pro components and export `globals.css` + `SKILL.md` at https://knowns-ui.com/studio.

## Avoid

- Mixing multiple styles or conflicting corner-radius families inside the same screen.
- Editing installed `components/ui/knowns/*` files to hardcode colours, shadows, or border radii.
- Using loud neon glows or low-contrast transparent surfaces that fail readability in light or dark mode.

## Checklist

- [ ] `data-kn-style="<id>"` is applied at the app root and documented in `globals.css`.
- [ ] Both `:root` (light) and `.dark` (dark) define matching `--kn-accent` and `--kn-accent-foreground` pairs.
- [ ] All real Knowns UI primitives (`Button`, `Input`, `SegmentedControl`, `Badge`, `Card`) share one radius and motion cadence.
- [ ] Verified in light mode, dark mode, 390px mobile width, and with `prefers-reduced-motion: reduce`.

> Tip: Connect the Knowns UI MCP server (`https://knowns-ui.com/mcp`) to call `search_components` or `get_skill` for production React components and live motion references.
