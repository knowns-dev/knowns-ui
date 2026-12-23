---
name: knu-editor-interactions
description: Build rich-text editor interactions with ranked slash commands, selection-anchored toolbars, atomic mentions, markdown shortcuts, and per-block placeholders.
version: 1.0.0
metadata:
  updatedAt: "2026-12-22"
---

# Editor Interactions

A rich-text editor feels cheap when its controls ignore the text. The toolbar follows the mouse instead of the selection, clicking Bold collapses the selection, the slash menu jumps sideways as you type, markdown markers stay behind, and mentions are ordinary text the caret can split. Build every floating control from the text that triggered it.

## Moments

| Moment | What happens | Timing |
| --- | --- | --- |
| "/" typed at a block start or after a space | Menu opens under the "/" anchored to the trigger character, first row active | 200 ms spring in, 140 ms out |
| Query changes ("/he") | Rows rank fuzzily with word-start bonuses; matched letters highlight; the menu keeps its x and side | 180 ms row glide |
| Up or Down, Enter, Escape | Active row moves, Enter runs the command on the block, Escape closes and leaves the query text | fill 120 ms |
| Command or markdown shortcut converts a block | Block changes type in place: "## " to heading, "- " to bullet, "[] " to to-do, "> " to quote, "```" to code | 240 ms ease |
| Inline markers close | `**bold**`, `_italic_`, `~~strike~~`, and backtick code drop their markers and apply the mark | 160 ms |
| Mouse releases on a selection | One floating toolbar appears above the first line, centered and clamped inside the frame; flips below when there is no room | in 160 ms, keyboard after 300 ms idle |
| Selection moves while the toolbar is open | The toolbar glides to the new selection center; it never fades out and back in | 160 ms glide |
| Toolbar button pressed | Selection stays intact and the mark toggles; aria-pressed follows the selection | fill 120 ms |
| "@" typed | People menu opens under the "@", recent first; Enter inserts an atomic chip and a space | chip 180 ms spring |
| Empty block holds the caret | Only that block shows a placeholder naming its type ("Heading 2", "To-do", "Type '/' for commands") | 160 ms |

## Use the runtime

Copy `editor-interactions.js` and `editor-interactions.css` into the project. The runtime expects a contenteditable root whose blocks are direct children.

```html
<div class="knu-editor-shell">
  <div class="knu-editor" contenteditable="true" aria-label="Notes"></div>
  <div class="knu-toolbar" role="toolbar" aria-label="Format">
    <button type="button" data-mark="bold" aria-label="Bold">B</button>
    <button type="button" data-mark="italic" aria-label="Italic">I</button>
  </div>
</div>
```

```js
import { createEditor, rankCommands, slashTrigger, placeFloating } from "./editor-interactions.js";
import "./editor-interactions.css";

const editor = createEditor(document.querySelector(".knu-editor"), {
  container: document.querySelector(".knu-editor-shell"),
  toolbar: document.querySelector(".knu-toolbar"),
  commands: [
    { id: "heading2", title: "Heading 2", detail: "Section heading", hint: "##", keywords: ["h2"], type: "heading2" },
    { id: "todo", title: "To-do list", detail: "Track a task", hint: "[]", keywords: ["task"], type: "todo" },
  ],
  people: [
    { id: "nora", name: "Nora Vale", role: "Product designer" },
    { id: "eli", name: "Eli Moss", role: "Engineer" },
  ],
  onAnnounce: (text) => { liveRegion.textContent = text; },
});
```

## Rules

- Anchor menus to the trigger character's rectangle and the toolbar to the selection's line boxes. Never use the pointer coordinates: keyboard selections have no mouse, and a long drag ends far from the words.
- The slash menu's x is the trigger's x, not the caret's. Typing the query must not slide the menu. Choose above or below once by available room, then keep that side as the list filters.
- Rank like people type. A contiguous match beats a scattered one, a word-start match beats one inside a word, and keywords such as "h2" rank below titles. Highlight matched letters with a quiet tint, never bold that changes width.
- Show the toolbar on pointerup, or 300 ms after a keyboard selection settles. Once open, glide it on selectionchange instead of remounting. Prevent mousedown on toolbar buttons so the selection stays in the editor.
- Convert markdown only at the start of a block when the space or closing character is typed. Keep the caret's text offset and do not trigger on paste or inside code blocks.
- Mentions are `contenteditable="false"` chips that read as the person's name. Add a normal space after the chip. Arrow keys skip the chip and one Backspace deletes it whole.
- Draw placeholders with `data-placeholder` and `::after`, positioned absolutely so clicks land in the block and the caret sits at the start. Add `aria-placeholder` for screen readers.
- Sanitize pasted HTML, keeping only supported marks and blocks.

## Accessibility

- Menus are `role="listbox"` with `role="option"` rows. While a menu is open, the editor keeps `aria-controls`, `aria-activedescendant`, and `aria-autocomplete="list"`; focus never leaves the text.
- Announce state changes once: the command count when a menu opens, the new block type after conversion, the mentioned name after insertion.
- The toolbar is `role="toolbar"` with one tab stop. Alt+F10 moves focus into it and Escape returns to the text with the selection intact.
- Mention chips expose the person's name as their text. Avatars and icons are decorative.

## Reduced motion

Under `prefers-reduced-motion: reduce` nothing scales, slides, or morphs. Menus and the toolbar appear and disappear, conversions change blocks at once, and every state change and announcement still happens.

## Verify

Run `node check-editor-interactions.mjs ./src --strict`. It flags toolbars anchored to the mouse, toolbar state mounted on every selectionchange, unsanitized paste, placeholder attributes on contenteditable, and menus without listbox roles.

- Type "/" in an empty block, after a space, and after a letter. It opens only for the first two. Type "he": Heading 2 ranks first. Arrow keys move the active row, Enter converts the block, Escape leaves the text.
- Type "## " at the start of a line: the block becomes a heading with no hash marks left. Type "**bold**": the markers disappear and the word is bold.
- Drag-select text: the toolbar appears once on mouse release above the selection. Click Bold: the selection stays and the mark applies. Select the first word near the top edge: the toolbar flips below.
- Type "@mi" and press Enter: an atomic chip appears with a trailing space, one Backspace removes it whole, arrow keys skip it.
- Empty blocks: only the block holding the caret shows a placeholder, and its label matches the block type.
- Emulate reduced motion and check with a screen reader that menu rows and conversions are announced.
