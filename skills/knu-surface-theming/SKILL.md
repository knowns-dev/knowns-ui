---
name: knu-surface-theming
description: Semantic OKLCH surface architecture, light and dark elevation hierarchy, WCAG 4.5:1 contrast math, multi-accent token derivation, and zero-FOUC theme switching. Use when building themes, design tokens, dark mode, or auditing hardcoded colors in UI components.
version: 1.0.0
metadata:
  updatedAt: "2026-12-22"
---

# Surface Theming

Cohesive light and dark interfaces come from semantic surface roles, not scattered hex codes. Components never ask "is it dark mode?"; they read surface, ink, border, and accent tokens whose contrast is mathematically verified in both themes.

## 1. Semantic surface hierarchy (4 layers, never gray soup)

Define four explicit elevation surfaces in OKLCH so light mode uses crisp tonal separation and dark mode uses quiet luminance steps without harsh `#000000` voids:

| Role | Token | Purpose |
| --- | --- | --- |
| Canvas | `--background` | Page backdrop and primary reading canvas |
| Surface | `--card` | Elevated panels, dialogs, and primary containers |
| Subtle fill | `--muted` | Secondary wells, segmented tracks, and code surfaces |
| Hairline | `--border` | Low-contrast structural dividers derived via `color-mix` |

Never nest more than two bordered surface layers. Use spacing and subtle tonal shift before adding another border.

## 2. WCAG contrast verified by math

Every foreground/background pair must meet WCAG AA (`>= 4.5:1` for body text, `>= 3.0:1` for large text and UI controls) in both light and dark modes.

- Use `contrastRatio(fgHex, bgHex)` and `ensureContrast(fgHex, bgHex, 4.5)` from `surface-theming.js` to validate palettes programmatically during token generation or tests.
- Keep muted body copy (`--muted-foreground`) at or above `4.5:1` against both `--background` and `--card`.

## 3. Calibrated multi-accent derivation in OKLCH

When users switch brand accents (Neutral, Cobalt, Emerald, Amber, Rose), derive the full accent family from a single hue and chroma via `deriveAccentScale(hue, chroma)` instead of hand-picking mismatched hex values:

- `--accent`: primary brand fill tuned for crisp legibility
- `--accent-foreground`: guaranteed high-contrast ink on top of `--accent`
- `--accent-soft`: low-opacity tint for active pills and selected rows
- `--ring`: visible keyboard focus outline in both themes

## 4. Zero-FOUC SSR theme boot and native `color-scheme`

Flash of wrong theme breaks polish on the very first paint.

- Inject `createThemeBootScript()` inline in `<head>` before stylesheets paint so `document.documentElement` receives `.dark` and `style.colorScheme` synchronously.
- Always declare `color-scheme: light` on `:root` and `color-scheme: dark` on `.dark` so native scrollbars, date pickers, and form controls match automatically.
- Suppress global transition storms during theme flips by toggling `data-theme-switching` for one frame (`.kn-st-switching * { transition: none !important }`).

## What never happens

- Never hardcode raw hex or RGB colors (`#111`, `#e5e5e5`, `bg-[#18181b]`) inside reusable UI components.
- Never pair light-only Tailwind utilities (`bg-slate-50`, `text-gray-700`, `border-zinc-200`) without a semantic token or `dark:` counterpart.
- Never ship a `.dark` CSS block without `color-scheme: dark`.
- Never use stark `#000000` backgrounds with `#ffffff` borders on dense product UI.

## Included runtime & CLI checker

- `surface-theming.js`: zero-dependency ESM helpers (`contrastRatio`, `ensureContrast`, `deriveAccentScale`, `buildThemeVars`, `createThemeBootScript`, `applyTheme`).
- `surface-theming.css`: calibrated OKLCH light/dark tokens, hairline ring utilities, and transition-free theme-switch guard.
- `check-surface-theming.mjs`: run `node check-surface-theming.mjs ./src --strict` in CI to catch hardcoded hex colors, unpaired light-only utilities, stark `#000000`, and missing `color-scheme: dark`.
