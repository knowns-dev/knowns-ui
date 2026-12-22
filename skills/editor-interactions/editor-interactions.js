/**
 * editor-interactions.js
 * Zero-dependency ESM runtime for rich-text editor interactions:
 * - fuzzy slash command ranking and trigger detection
 * - mention queries and atomic chips
 * - markdown block and inline shortcuts
 * - floating selection toolbar placement and selection-safe marks
 * - per-block placeholders
 */

export const DEFAULT_COMMANDS = [
  { id: "heading2", title: "Heading 2", detail: "Section heading", hint: "##", keywords: ["h2", "title", "heading"], type: "heading2" },
  { id: "todo", title: "To-do list", detail: "Track a task", hint: "[]", keywords: ["task", "todo", "checkbox"], type: "todo" },
  { id: "bullet", title: "Bullet list", detail: "Simple list", hint: "-", keywords: ["ul", "list"], type: "bullet" },
  { id: "quote", title: "Quote", detail: "Cite a source", hint: ">", keywords: ["blockquote"], type: "quote" },
  { id: "code", title: "Code block", detail: "Monospace block", hint: "```", keywords: ["pre", "snippet"], type: "code" },
];

export const DEFAULT_PEOPLE = [
  { id: "nora", name: "Nora Vale", role: "Product designer" },
  { id: "eli", name: "Eli Moss", role: "Engineer" },
  { id: "kai", name: "Kai Sato", role: "Researcher" },
];

/** Score a query against text. Returns null when not every character matches. */
export function fuzzyScore(query, text) {
  const q = String(query ?? "").trim().toLowerCase();
  if (!q) return { score: 0, indices: [] };
  const t = String(text ?? "").toLowerCase();
  let qi = 0;
  let score = 0;
  let streak = 0;
  let prev = -2;
  const indices = [];
  for (let i = 0; i < t.length && qi < q.length; i++) {
    if (t[i] !== q[qi]) continue;
    const wordStart = i === 0 || /[\s\-_/]/.test(t[i - 1]);
    score += 10;
    if (wordStart) score += 25;
    if (i === prev + 1) {
      streak++;
      score += streak * 6;
    } else {
      streak = 0;
    }
    indices.push(i);
    prev = i;
    qi++;
  }
  if (qi < q.length) return null;
  if (t.startsWith(q)) score += 40;
  return { score, indices };
}

/** Rank commands for a slash query. Ties keep the original order. */
export function rankCommands(query, commands = DEFAULT_COMMANDS) {
  const q = String(query ?? "").trim();
  if (!q) return commands.map((command, order) => ({ command, score: 0, indices: [], order }));
  const lower = q.toLowerCase();
  const out = [];
  commands.forEach((command, order) => {
    const title = fuzzyScore(q, command.title);
    const keywordHit = (command.keywords ?? []).some((keyword) => String(keyword).toLowerCase().startsWith(lower));
    if (title) out.push({ command, score: title.score + (keywordHit ? 5 : 0), indices: title.indices, order });
    else if (keywordHit) out.push({ command, score: 5, indices: [], order });
  });
  return out.sort((a, b) => b.score - a.score || a.order - b.order);
}

/** Detect an open slash query in the text before the caret. */
export function slashTrigger(textBeforeCaret) {
  const match = /(?:^|\s)\/([^\s/]*)$/.exec(String(textBeforeCaret ?? ""));
  if (!match) return null;
  const start = match.index + (match[0].startsWith("/") ? 0 : 1);
  return { query: match[1], start };
}

/** Detect an open mention query. One space is allowed inside the query. */
export function mentionTrigger(textBeforeCaret) {
  const match = /(?:^|\s)@([^\s@]*(?: [^\s@]+)?)$/.exec(String(textBeforeCaret ?? ""));
  if (!match) return null;
  const start = match.index + (match[0].startsWith("@") ? 0 : 1);
  return { query: match[1], start };
}

/** Detect a block markdown shortcut typed at the start of a block. */
export function matchBlockShortcut(text) {
  const value = String(text ?? "");
  const rules = [
    [/^###\s$/, "heading3", "###"],
    [/^##\s$/, "heading2", "##"],
    [/^#\s$/, "heading1", "#"],
    [/^[-*]\s$/, "bullet", "-"],
    [/^\d+\.\s$/, "ordered", "1."],
    [/^\[\s?\]\s$/, "todo", "[]"],
    [/^>\s$/, "quote", ">"],
    [/^```$/, "code", "```"],
    [/^---$/, "divider", "---"],
  ];
  for (const [pattern, type, marker] of rules) {
    if (pattern.test(value)) return { type, marker };
  }
  return null;
}

/** Detect a closed inline markdown marker right before the caret. */
export function matchInlineMark(text) {
  const value = String(text ?? "");
  const rules = [
    [/\*\*([^*\s][^*]*)\*\*$/, "bold", "**"],
    [/~~([^~\s][^~]*)~~$/, "strike", "~~"],
    [/`([^`\s][^`]*)`$/, "code", "`"],
    [/_([^_\s][^_]*)_$/, "italic", "_"],
  ];
  for (const [pattern, mark, marker] of rules) {
    const match = pattern.exec(value);
    if (match) return { mark, text: match[1], start: match.index, end: value.length, marker };
  }
  return null;
}

/** Place a floating element above or below an anchor, clamped inside the frame. */
export function placeFloating({ anchor, frame, size, gap = 8, prefer = "above" }) {
  const f = {
    left: frame.left ?? 0,
    top: frame.top ?? 0,
    width: frame.width ?? frame.right ?? 0,
    height: frame.height ?? frame.bottom ?? 0,
  };
  const a = {
    left: anchor.left ?? 0,
    top: anchor.top ?? 0,
    width: anchor.width ?? 0,
    height: anchor.height ?? 0,
  };
  const s = { width: size.width ?? 0, height: size.height ?? 0 };
  let side = prefer;
  let top = prefer === "above" ? a.top - gap - s.height : a.top + a.height + gap;
  if (prefer === "above" && top < f.top + gap) {
    side = "below";
    top = a.top + a.height + gap;
  } else if (prefer === "below" && top + s.height > f.top + f.height - gap) {
    side = "above";
    top = a.top - gap - s.height;
  }
  let left = a.left + a.width / 2 - s.width / 2;
  const minLeft = f.left + gap;
  const maxLeft = Math.max(minLeft, f.left + f.width - s.width - gap);
  left = Math.min(Math.max(left, minLeft), maxLeft);
  return { top, left, side };
}

const PLACEHOLDERS = {
  h1: "Heading 1",
  h2: "Heading 2",
  h3: "Heading 3",
  p: "Type '/' for commands",
  blockquote: "Quote",
  pre: "Code",
  div: "Type '/' for commands",
};

function placeholderFor(block) {
  if (block.matches(".knu-list-item")) {
    const kind = block.dataset.list;
    if (kind === "todo") return "To-do";
    if (kind === "ordered") return "List item";
    return "List";
  }
  return PLACEHOLDERS[block.tagName.toLowerCase()] ?? "Type '/' for commands";
}

function blockOf(root, node) {
  let el = node && node.nodeType === 1 ? node : node?.parentElement;
  while (el && el !== root) {
    if (el.parentElement === root) return el;
    el = el.parentElement;
  }
  return null;
}

function lastBlock(root) {
  return root.lastElementChild;
}

function selectionRange() {
  const sel = typeof window !== "undefined" ? window.getSelection() : null;
  if (!sel || !sel.rangeCount) return null;
  return { sel, range: sel.getRangeAt(0) };
}

function textBeforeCaret(block) {
  const info = selectionRange();
  if (!info || !block.contains(info.range.startContainer)) return "";
  const pre = info.range.cloneRange();
  pre.selectNodeContents(block);
  pre.setEnd(info.range.startContainer, info.range.startOffset);
  return pre.toString();
}

function caretOffset(block) {
  const info = selectionRange();
  if (!info || !block.contains(info.range.startContainer)) return 0;
  const pre = info.range.cloneRange();
  pre.selectNodeContents(block);
  pre.setEnd(info.range.startContainer, info.range.startOffset);
  return pre.toString().length;
}

function rangeForOffsets(block, start, end) {
  const walker = document.createTreeWalker(block, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  let pos = 0;
  let started = false;
  let node;
  while ((node = walker.nextNode())) {
    const len = node.nodeValue.length;
    if (!started && start >= pos && start <= pos + len) {
      range.setStart(node, start - pos);
      started = true;
    }
    if (started && end >= pos && end <= pos + len) {
      range.setEnd(node, end - pos);
      break;
    }
    pos += len;
  }
  if (!started) {
    range.selectNodeContents(block);
    range.collapse(false);
  }
  return range;
}

function deleteOffsets(block, start, end) {
  const range = rangeForOffsets(block, start, end);
  range.deleteContents();
  const caret = document.createRange();
  caret.setStart(range.startContainer, range.startOffset);
  caret.collapse(true);
  const sel = window.getSelection();
  sel.removeAllRanges();
  sel.addRange(caret);
}

function placeCaret(el, atEnd = true) {
  if (!el) return;
  const range = document.createRange();
  range.selectNodeContents(el);
  range.collapse(!atEnd);
  const sel = window.getSelection();
  sel.removeAllRanges();
  sel.addRange(range);
}

function insertAtCaret(node) {
  const info = selectionRange();
  if (!info) return;
  const range = info.range;
  range.deleteContents();
  range.insertNode(node);
  const caret = document.createRange();
  caret.setStartAfter(node);
  caret.collapse(true);
  info.sel.removeAllRanges();
  info.sel.addRange(caret);
}

function makeBlock(type, sourceText = "") {
  let el;
  switch (type) {
    case "heading1":
      el = document.createElement("h1");
      break;
    case "heading2":
      el = document.createElement("h2");
      break;
    case "heading3":
      el = document.createElement("h3");
      break;
    case "bullet":
      el = document.createElement("div");
      el.className = "knu-list-item";
      el.dataset.list = "bullet";
      break;
    case "ordered":
      el = document.createElement("div");
      el.className = "knu-list-item";
      el.dataset.list = "ordered";
      break;
    case "todo":
      el = document.createElement("div");
      el.className = "knu-list-item knu-todo-item";
      el.dataset.list = "todo";
      el.dataset.checked = "false";
      break;
    case "quote":
      el = document.createElement("blockquote");
      break;
    case "code":
      el = document.createElement("pre");
      break;
    default:
      el = document.createElement("p");
  }
  if (sourceText) el.textContent = sourceText;
  else el.innerHTML = "<br>";
  return el;
}

function convertBlock(root, block, type) {
  const text = block.textContent ?? "";
  if (type === "divider") {
    const hr = document.createElement("hr");
    block.replaceWith(hr);
    const next = document.createElement("p");
    next.innerHTML = "<br>";
    hr.after(next);
    placeCaret(next, false);
    return next;
  }
  const next = makeBlock(type, text);
  block.replaceWith(next);
  placeCaret(next, Boolean(text));
  return next;
}

/**
 * Attach editor interactions to a contenteditable root whose block elements are
 * direct children. Returns a controller with destroy().
 */
export function createEditor(root, options = {}) {
  if (!root) return { destroy() {}, closeMenu() {}, run() {} };
  const commands = options.commands ?? DEFAULT_COMMANDS;
  const people = options.people ?? DEFAULT_PEOPLE;
  const container = options.container ?? root.parentElement;
  const toolbar = options.toolbar ?? null;
  const announce = typeof options.onAnnounce === "function" ? options.onAnnounce : () => {};
  const reduced = options.reduced ?? (typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches);

  root.setAttribute("role", "textbox");
  root.setAttribute("aria-multiline", "true");
  if (!root.hasAttribute("aria-label")) root.setAttribute("aria-label", "Editor");

  let menuEl = null;
  let menuState = null;
  let pointerDown = false;
  let keyboardTimer = null;
  let toolbarTimer = null;
  const listeners = [];

  const on = (target, type, handler, capture = false) => {
    target.addEventListener(type, handler, capture);
    listeners.push(() => target.removeEventListener(type, handler, capture));
  };

  function closeMenu() {
    menuState = null;
    if (menuEl) {
      menuEl.remove();
      menuEl = null;
    }
    root.removeAttribute("aria-controls");
    root.removeAttribute("aria-activedescendant");
    root.removeAttribute("aria-expanded");
    root.removeAttribute("aria-autocomplete");
  }

  function currentBlock() {
    const info = selectionRange();
    if (info && root.contains(info.range.startContainer)) {
      const block = blockOf(root, info.range.startContainer);
      if (block) return block;
    }
    return lastBlock(root);
  }

  function triggerRect(block, start) {
    try {
      const range = rangeForOffsets(block, start, start + 1);
      const rect = range.getBoundingClientRect();
      if (rect && (rect.width > 0 || rect.height > 0)) return rect;
    } catch {
      /* fall through */
    }
    const rect = block.getBoundingClientRect();
    return { left: rect.left, top: rect.top, width: 12, height: rect.height || 20, bottom: rect.top + (rect.height || 20) };
  }

  function optionItems() {
    if (!menuState) return [];
    if (menuState.kind === "slash") {
      return rankCommands(menuState.query, commands).map((entry) => ({ kind: "command", ...entry }));
    }
    const q = menuState.query.trim();
    const scored = [];
    people.forEach((person, order) => {
      const hit = q ? fuzzyScore(q, person.name) : { score: 0, indices: [] };
      if (hit) scored.push({ person, score: hit.score, indices: hit.indices, order });
    });
    return scored.sort((a, b) => b.score - a.score || a.order - b.order).map((entry) => ({ kind: "person", ...entry }));
  }

  function renderMenu() {
    if (!menuState) return;
    const items = optionItems();
    menuState.items = items;
    if (menuState.active >= items.length) menuState.active = Math.max(0, items.length - 1);
    if (!menuEl) {
      menuEl = document.createElement("div");
      menuEl.className = "knu-menu-pop";
      (container ?? document.body).appendChild(menuEl);
    }
    menuEl.className = `knu-menu-pop knu-${menuState.kind}-menu`;
    menuEl.setAttribute("role", "listbox");
    menuEl.setAttribute("aria-label", menuState.kind === "slash" ? "Commands" : "People");
    menuEl.textContent = "";
    items.forEach((item, index) => {
      const row = document.createElement("button");
      row.type = "button";
      row.className = "knu-option";
      row.id = `knu-option-${menuState.kind}-${index}`;
      row.setAttribute("role", "option");
      row.setAttribute("aria-selected", index === menuState.active ? "true" : "false");
      row.tabIndex = -1;
      if (index === menuState.active) row.dataset.active = "true";
      if (item.kind === "command") {
        const label = document.createElement("span");
        label.className = "knu-option-label";
        const title = item.command.title;
        const matched = new Set(item.indices);
        for (let i = 0; i < title.length; i++) {
          if (matched.has(i)) {
            const mark = document.createElement("mark");
            mark.textContent = title[i];
            label.appendChild(mark);
          } else {
            label.appendChild(document.createTextNode(title[i]));
          }
        }
        row.appendChild(label);
        if (item.command.detail) {
          const detail = document.createElement("small");
          detail.textContent = item.command.detail;
          row.appendChild(detail);
        }
        if (item.command.hint) {
          const hint = document.createElement("kbd");
          hint.textContent = item.command.hint;
          row.appendChild(hint);
        }
      } else {
        const avatar = document.createElement("span");
        avatar.className = "knu-option-avatar";
        avatar.textContent = item.person.name.slice(0, 1);
        avatar.setAttribute("aria-hidden", "true");
        row.appendChild(avatar);
        const label = document.createElement("span");
        label.className = "knu-option-label";
        label.textContent = item.person.name;
        row.appendChild(label);
        if (item.person.role) {
          const detail = document.createElement("small");
          detail.textContent = item.person.role;
          row.appendChild(detail);
        }
      }
      row.addEventListener("mousedown", (event) => event.preventDefault());
      row.addEventListener("click", () => runOption(index));
      menuEl.appendChild(row);
    });

    const block = menuState.block;
    const anchor = triggerRect(block, menuState.start);
    const containerEl = container ?? document.body;
    const containerRect = containerEl.getBoundingClientRect();
    const sx = containerRect.width / Math.max(1, containerEl.offsetWidth);
    const sy = containerRect.height / Math.max(1, containerEl.offsetHeight);
    const frame = {
      left: containerRect.left,
      top: containerRect.top,
      width: containerRect.width,
      height: containerRect.height,
    };
    const size = { width: menuEl.offsetWidth, height: menuEl.offsetHeight };
    const place = placeFloating({ anchor, frame, size, gap: 6, prefer: "below" });
    menuEl.style.left = `${Math.round((place.left - containerRect.left - containerEl.clientLeft * sx) / sx)}px`;
    menuEl.style.top = `${Math.round((place.top - containerRect.top - containerEl.clientTop * sy) / sy)}px`;
    menuEl.dataset.side = place.side;

    const active = items[menuState.active];
    root.setAttribute("aria-controls", menuEl.id || (menuEl.id = `knu-${menuState.kind}-menu`));
    root.setAttribute("aria-autocomplete", "list");
    root.setAttribute("aria-expanded", "true");
    if (active) root.setAttribute("aria-activedescendant", `knu-option-${menuState.kind}-${menuState.active}`);
    else root.removeAttribute("aria-activedescendant");
    if (options.onMenuOpen && menuState.query === "" && items.length) options.onMenuOpen(menuState.kind, items.length);
  }

  function updateMenu() {
    const block = currentBlock();
    if (!block) {
      closeMenu();
      return;
    }
    const before = textBeforeCaret(block);
    const slash = slashTrigger(before);
    if (slash) {
      const same = menuState && menuState.kind === "slash" && menuState.block === block && menuState.start === slash.start;
      menuState = { kind: "slash", query: slash.query, start: slash.start, block, active: same ? menuState.active : 0, items: [] };
      renderMenu();
      return;
    }
    const mention = mentionTrigger(before);
    if (mention) {
      const same = menuState && menuState.kind === "mention" && menuState.block === block && menuState.start === mention.start;
      menuState = { kind: "mention", query: mention.query, start: mention.start, block, active: same ? menuState.active : 0, items: [] };
      renderMenu();
      return;
    }
    closeMenu();
  }

  function runOption(index) {
    if (!menuState) return;
    const items = menuState.items?.length ? menuState.items : optionItems();
    const item = items[index];
    if (!item) return;
    const state = menuState;
    const block = state.block;
    const end = caretOffset(block);
    deleteOffsets(block, state.start, Math.max(state.start, end));
    closeMenu();
    if (item.kind === "command") {
      const command = item.command;
      if (command.run) {
        command.run({ editor: root, block, type: command.type });
      } else if (command.type) {
        convertBlock(root, block, command.type);
      }
      announce(command.title);
      refreshPlaceholders();
    } else {
      const person = item.person;
      const chip = document.createElement("span");
      chip.className = "knu-mention";
      chip.contentEditable = "false";
      chip.dataset.id = person.id;
      chip.setAttribute("aria-label", `Mentioned ${person.name}`);
      chip.textContent = person.name;
      insertAtCaret(chip);
      const space = document.createTextNode("\u00a0");
      insertAtCaret(space);
      announce(`Mentioned ${person.name}`);
      refreshPlaceholders();
    }
    if (options.onChange) options.onChange();
  }

  function refreshPlaceholders() {
    const blocks = Array.from(root.children).filter((el) => el.nodeType === 1);
    const info = selectionRange();
    let active = null;
    if (info && root.contains(info.range.startContainer)) active = blockOf(root, info.range.startContainer);
    const docEmpty = !root.textContent || !root.textContent.trim();
    for (const block of blocks) {
      block.removeAttribute("data-placeholder");
      if (block.tagName === "HR" || block.tagName === "PRE") continue;
      const empty = !block.textContent || !block.textContent.trim();
      if (!empty) continue;
      if (block === active || (!active && docEmpty && block === blocks[0])) {
        block.dataset.placeholder = placeholderFor(block);
      }
    }
  }

  function applyInlineMark() {
    const info = selectionRange();
    if (!info || info.range.startContainer.nodeType !== 3) return false;
    const textNode = info.range.startContainer;
    const before = textNode.nodeValue.slice(0, info.range.startOffset);
    const match = matchInlineMark(before);
    if (!match) return false;
    const range = document.createRange();
    range.setStart(textNode, match.start);
    range.setEnd(textNode, match.end);
    range.deleteContents();
    const tag = match.mark === "bold" ? "strong" : match.mark === "italic" ? "em" : match.mark === "strike" ? "s" : "code";
    const el = document.createElement(tag);
    el.textContent = match.text;
    const insert = document.createRange();
    insert.setStart(textNode, match.start);
    insert.collapse(true);
    insert.insertNode(el);
    const caret = document.createRange();
    caret.setStartAfter(el);
    caret.collapse(true);
    info.sel.removeAllRanges();
    info.sel.addRange(caret);
    return true;
  }

  function onInput() {
    const info = selectionRange();
    if (!info || !root.contains(info.range.startContainer)) {
      refreshPlaceholders();
      return;
    }
    const block = blockOf(root, info.range.startContainer);
    if (block) {
      const before = textBeforeCaret(block);
      const shortcut = matchBlockShortcut(before);
      if (shortcut && before === (block.textContent ?? "") && !block.closest("pre")) {
        deleteOffsets(block, 0, before.length);
        convertBlock(root, block, shortcut.type);
        announce(shortcut.type === "heading2" ? "Heading 2" : shortcut.type);
        closeMenu();
        refreshPlaceholders();
        if (options.onChange) options.onChange();
        return;
      }
      if (!block.closest("pre") && applyInlineMark()) {
        closeMenu();
        refreshPlaceholders();
        if (options.onChange) options.onChange();
        return;
      }
    }
    updateMenu();
    refreshPlaceholders();
    if (options.onChange) options.onChange();
  }

  function onKeyDown(event) {
    if (menuState) {
      const items = menuState.items?.length ? menuState.items : optionItems();
      if (event.key === "ArrowDown" || event.key === "ArrowUp") {
        event.preventDefault();
        if (items.length) {
          const delta = event.key === "ArrowDown" ? 1 : -1;
          menuState.active = (menuState.active + delta + items.length) % items.length;
          renderMenu();
          menuEl?.querySelector(`[data-active="true"]`)?.scrollIntoView?.({ block: "nearest" });
        }
        return;
      }
      if (event.key === "Enter" || event.key === "Tab") {
        event.preventDefault();
        runOption(menuState.active);
        return;
      }
      if (event.key === "Escape") {
        event.preventDefault();
        closeMenu();
        return;
      }
    }
    if (event.altKey && event.key === "F10" && toolbar) {
      event.preventDefault();
      toolbar.querySelector("button")?.focus();
      return;
    }
    if (event.key === "Escape" && toolbar?.dataset.open === "true") {
      hideToolbar();
      root.focus();
    }
  }

  function updateToolbarState() {
    if (!toolbar) return;
    const map = { bold: "bold", italic: "italic", underline: "underline", strike: "strikeThrough" };
    toolbar.querySelectorAll("[data-mark]").forEach((button) => {
      const command = map[button.dataset.mark];
      let pressed = false;
      try {
        pressed = command ? document.queryCommandState(command) : false;
      } catch {
        pressed = false;
      }
      button.setAttribute("aria-pressed", pressed ? "true" : "false");
    });
  }

  function hideToolbar() {
    if (toolbar) {
      delete toolbar.dataset.open;
      delete toolbar.dataset.side;
    }
  }

  function syncToolbar() {
    if (!toolbar) return;
    const info = selectionRange();
    if (!info || info.range.collapsed || !root.contains(info.range.startContainer) || !root.contains(info.range.endContainer)) {
      hideToolbar();
      return;
    }
    let rect = info.range.getBoundingClientRect();
    if (!rect || (!rect.width && !rect.height)) {
      const rects = info.range.getClientRects();
      rect = rects && rects.length ? rects[0] : null;
    }
    if (!rect) {
      hideToolbar();
      return;
    }
    toolbar.dataset.open = "true";
    const size = { width: toolbar.offsetWidth, height: toolbar.offsetHeight };
    const containerEl = container ?? document.body;
    const containerRect = containerEl.getBoundingClientRect();
    const sx = containerRect.width / Math.max(1, containerEl.offsetWidth);
    const sy = containerRect.height / Math.max(1, containerEl.offsetHeight);
    const frame = { left: containerRect.left, top: containerRect.top, width: containerRect.width, height: containerRect.height };
    const place = placeFloating({ anchor: rect, frame, size, gap: 8, prefer: "above" });
    toolbar.style.left = `${Math.round((place.left - containerRect.left - containerEl.clientLeft * sx) / sx)}px`;
    toolbar.style.top = `${Math.round((place.top - containerRect.top - containerEl.clientTop * sy) / sy)}px`;
    toolbar.dataset.side = place.side;
    updateToolbarState();
  }

  function scheduleKeyboardToolbar() {
    if (keyboardTimer) clearTimeout(keyboardTimer);
    keyboardTimer = setTimeout(() => {
      keyboardTimer = null;
      if (!pointerDown) syncToolbar();
    }, 300);
  }

  function onSelectionChange() {
    if (!toolbar) return;
    const info = selectionRange();
    const inside = Boolean(info && root.contains(info.sel.anchorNode) && root.contains(info.sel.focusNode));
    if (!inside) {
      hideToolbar();
      return;
    }
    if (toolbar.dataset.open === "true") syncToolbar();
    else if (!pointerDown) scheduleKeyboardToolbar();
  }

  function onPointerDown(event) {
    pointerDown = true;
    if (toolbar && toolbar.contains(event.target)) return;
    hideToolbar();
  }

  function onPointerUp() {
    pointerDown = false;
    if (toolbarTimer) clearTimeout(toolbarTimer);
    toolbarTimer = setTimeout(() => {
      toolbarTimer = null;
      syncToolbar();
    }, 0);
  }

  function onKeyUp() {
    if (!menuState) scheduleKeyboardToolbar();
  }

  function onToolbarMouseDown(event) {
    event.preventDefault();
  }

  function onToolbarClick(event) {
    const button = event.target.closest?.("[data-mark]");
    if (!button || !toolbar) return;
    const map = { bold: "bold", italic: "italic", underline: "underline", strike: "strikeThrough" };
    const command = map[button.dataset.mark];
    if (!command) return;
    try {
      document.execCommand(command, false);
    } catch {
      /* ignore unsupported command */
    }
    updateToolbarState();
    announce(button.getAttribute("aria-label") ?? button.dataset.mark ?? "Mark");
  }

  on(root, "input", onInput);
  on(root, "keydown", onKeyDown);
  on(root, "keyup", onKeyUp);
  on(root, "focusin", refreshPlaceholders);
  on(root, "focusout", () => setTimeout(refreshPlaceholders, 0));
  on(root, "mouseup", refreshPlaceholders);
  on(document, "pointerdown", onPointerDown, true);
  on(document, "pointerup", onPointerUp, true);
  on(document, "selectionchange", onSelectionChange);
  if (toolbar) {
    on(toolbar, "mousedown", onToolbarMouseDown);
    on(toolbar, "click", onToolbarClick);
    on(toolbar, "keydown", (event) => {
      if (event.key === "Escape") {
        event.preventDefault();
        hideToolbar();
        root.focus();
      }
    });
  }

  refreshPlaceholders();

  return {
    el: root,
    destroy() {
      closeMenu();
      hideToolbar();
      if (keyboardTimer) clearTimeout(keyboardTimer);
      if (toolbarTimer) clearTimeout(toolbarTimer);
      for (const off of listeners) off();
      listeners.length = 0;
    },
    closeMenu,
    openMenu() {
      updateMenu();
    },
    run(id) {
      const index = optionItems().findIndex((item) => item.kind === "command" && item.command.id === id);
      if (index >= 0) runOption(index);
    },
  };
}
