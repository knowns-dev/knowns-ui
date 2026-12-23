---
name: knu-cli
description: Install, search, preview, and wire Knowns UI components, blocks, templates, flows, and skills with npx knowns-ui@latest. Use whenever installing, searching, previewing, updating, or wiring Knowns UI components, blocks, templates, flows, or motion skills in a React 19 and Tailwind CSS v4 project.
version: 1.0.0
metadata:
  updatedAt: "2026-12-22"
---

# Knowns UI CLI & Registry

Use `npx knowns-ui@latest` as the primary workflow whenever adding or inspecting Knowns UI components, blocks, templates, flows, or skills in a React 19 and Tailwind CSS v4 project. Installed files land as editable source in `components/ui/knowns/` and `lib/knowns/`.

## 1. Core CLI workflow

Run commands in this order so you never guess component names, props, or dependencies:

```bash
# 1. Initialize @knowns-ui and @knowns-ui-pro registries in components.json
npx knowns-ui@latest init [--no-key] [--no-skill] [--yes]

# 2. Discover available components, blocks, templates, and flows
npx knowns-ui@latest list [--free | --pro]
npx knowns-ui@latest search <query>

# 3. Always inspect before installing (usage, when to use/not, deps, files, props)
npx knowns-ui@latest view <name> [--examples | --source | --json]

# 4. Install components or complete multi-screen flows non-interactively
npx knowns-ui@latest add <names...> -y
npx knowns-ui@latest add flow/<slug> -y

# 5. Manage agent skills and MCP config
npx knowns-ui@latest skill list
npx knowns-ui@latest skill add <slug... | --motion>
npx knowns-ui@latest mcp [--client claude|cursor|vscode]

# 6. Authenticate or check Pro license status
npx knowns-ui@latest login
npx knowns-ui@latest whoami [--json]
npx knowns-ui@latest logout
```

- Always pass `-y` to `add` in non-interactive shells so the CLI does not block waiting on prompts.
- Pass `-o` (overwrite) ONLY when the user explicitly asks to replace existing installed files.
- Never hand-copy component source from docs when `npx knowns-ui@latest add` can install the exact files and dependencies.

## 2. Free vs Pro and .env.local security

- **Free items** require no license key and work out of the box.
- **Pro items** read `KNOWNS_LICENSE_KEY` from `.env.local` or the process environment.
- **Never** print, log, commit, or ask the user to paste `KNOWNS_LICENSE_KEY` into chat.
- Keep `.env.local` out of git (verify `.env*.local` is in `.gitignore`).
- **Error handling**: HTTP `401` means no license key was sent; HTTP `403` means the key is invalid or expired. Report which happened and stop.
- When a Pro key is missing or rejected, direct the user to run `npx knowns-ui@latest login` in their own terminal, or get a license at `https://knowns-ui.com/pricing`.

## 3. Post-install craft rules

- **Stack**: React 19 and Tailwind CSS v4.
- **Motion tokens**: Keep `knowns.css` imported in the global stylesheet so `--kn-dur-fast`, `--kn-dur`, `--kn-dur-slow`, `--kn-dur-travel`, `--kn-dur-celebrate`, `--kn-ease-out`, `--kn-ease-inout`, `--kn-ease-glide`, `--kn-ease-pop`, and `kn-*` keyframes remain defined.
- **Theming**: Style through shadcn tokens and `--kn-accent` / `--kn-accent-foreground`, never hardcoded hex colors.
- **Dark mode**: Components use the `.dark` class variant (`@custom-variant dark (&:is(.dark *));`). Verify screens in both light and dark modes.
- **Accessibility**: Preserve `prefers-reduced-motion: reduce` support, keyboard shortcuts, focus rings, and `aria-live` regions shipped by the components.
- **Ownership**: Do not edit installed files inside `components/ui/knowns/` or `lib/knowns/` unless the user explicitly asks. Compose and wrap them in the project's own files using props and `className`.

## 4. Knowns UI MCP server

Connect `https://knowns-ui.com/mcp` (or run `npx knowns-ui@latest mcp --client claude|cursor|vscode`) for live catalog and motion lookups. Free tools requiring no Pro key include `list_skills`, `get_skill`, `search_components`, `search_motions`, and `get_motion` (with a free personal key from `https://knowns-ui.com/account/license`).

## Avoid

- Skipping `npx knowns-ui@latest view <name>` and guessing prop names or import paths.
- Running `add` with `-o` without explicit user consent to overwrite local changes.
- Printing, echoing, or committing `KNOWNS_LICENSE_KEY`, or asking the user to paste keys in chat.
- Editing installed Knowns UI source files when a wrapper component or prop achieves the goal.

## Checklist

- [ ] Verified `components.json` has `@knowns-ui` and `@knowns-ui-pro` (or ran `npx knowns-ui@latest init -y`).
- [ ] Inspected items with `npx knowns-ui@latest view <name>` before running `add <names...> -y`.
- [ ] Kept `KNOWNS_LICENSE_KEY` strictly in `.env.local` (gitignored) and handled 401/403 cleanly.
- [ ] Preserved `knowns.css` tokens, `--kn-accent`, `.dark` support, and `prefers-reduced-motion`.

> Tip: Connect the Knowns UI MCP server (`https://knowns-ui.com/mcp`) to call `search_components` or `get_skill` for production React components and live motion references.
