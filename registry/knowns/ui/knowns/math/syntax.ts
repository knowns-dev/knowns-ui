/** @registry part-of="math" */
/**
 * What counts as a formula. One definition, shared by the rich editor, the read view and the
 * Markdown plugin, so text means the same thing everywhere.
 *
 *   $x^2$          inline: no space just inside the dollars, and no letter or digit after the last
 *   $$x^2$$        display: on lines of its own (or inline, in running text)
 *
 * The rules exist for money and shell variables: "$5 to $10", "$5-$10" and "$HOME/$USER"
 * stay text. `\$` is always a plain dollar.
 */

export interface Formula {
  /** The text as written, dollars included. */
  raw: string;
  latex: string;
  display: boolean;
}

/** The inline formula at the start of `src`, or null. */
export function inlineMathAt(src: string): Formula | null {
  if (src[0] !== "$") return null;
  const double = src[1] === "$";
  const open = double ? 2 : 1;
  const first = src[open];
  if (first === undefined || first === "$" || /\s/.test(first)) return null;
  for (let i = open; i < src.length; i++) {
    const c = src[i];
    if (c === "\n" || c === "`") return null;
    if (c === "\\") {
      i++;
      continue;
    }
    if (c !== "$") continue;
    // The first bare dollar closes the formula or there is none.
    if (double && src[i + 1] !== "$") return null;
    if (/\s/.test(src[i - 1] ?? "") || /[A-Za-z0-9$]/.test(src[i + open] ?? "")) return null;
    return { raw: src.slice(0, i + open), latex: src.slice(open, i), display: double };
  }
  return null;
}

const BLOCK = /^[ \t]{0,3}\$\$((?:(?!\$\$)[\s\S])+?)\$\$[ \t]*(?=\n|$)/;

/** The display formula that starts `src` as a block of its own, or null. */
export function blockMathAt(src: string): Formula | null {
  const m = BLOCK.exec(src);
  const body = m?.[1];
  if (!m || body === undefined || body.trim() === "" || /\n[ \t]*\n/.test(body)) return null;
  return { raw: m[0], latex: body.trim(), display: true };
}

/** A line's indentation and quote marks, which a display formula inside a list or quote carries. */
const PREFIX = /^[ \t]*(?:>[ \t]?)*[ \t]*/;
const FENCE = /^(`{3,}|~{3,})/;

/**
 * Every formula in a Markdown source, outside fenced code, code spans and web addresses, with the
 * index where each starts and ends.
 */
export function findMath(source: string): Array<Formula & { start: number; end: number }> {
  const out: Array<Formula & { start: number; end: number }> = [];
  if (!source.includes("$")) return out;
  let fence: string | null = null;
  let at = 0;
  while (at < source.length) {
    const nl = source.indexOf("\n", at);
    const lineEnd = nl === -1 ? source.length : nl;
    const line = source.slice(at, lineEnd);
    const prefix = PREFIX.exec(line)?.[0] ?? "";
    const body = line.slice(prefix.length);
    const mark = FENCE.exec(body)?.[1];
    if (fence) {
      if (mark?.startsWith(fence) && body.slice(mark.length).trim() === "") fence = null;
      at = lineEnd + 1;
      continue;
    }
    if (mark) {
      fence = mark;
      at = lineEnd + 1;
      continue;
    }
    if (body.startsWith("$$")) {
      // Gather the following lines without their prefix, so a quoted formula reads as one.
      // Stop at the first line containing a closing `$$` (BLOCK cannot match past it), keeping scanning O(n).
      const quoted = prefix.includes(">");
      const lines = [body];
      const ends = [lineEnd];
      let next = lineEnd + 1;
      let found = blockMathAt(body);
      if (!found && body.indexOf("$$", 2) === -1) {
        while (next < source.length) {
          const to = source.indexOf("\n", next);
          const end = to === -1 ? source.length : to;
          const text = source.slice(next, end);
          const p = PREFIX.exec(text)?.[0] ?? "";
          if (quoted && !p.includes(">")) break;
          const rest = text.slice(p.length);
          if (rest === "") break;
          lines.push(rest);
          ends.push(end);
          next = end + 1;
          if (rest.includes("$$")) {
            found = blockMathAt(lines.join("\n"));
            break;
          }
        }
      }
      if (found) {
        const end = ends[found.raw.split("\n").length - 1] ?? lineEnd;
        out.push({ ...found, start: at + prefix.length, end });
        at = end + 1;
        continue;
      }
    }
    for (let i = at; i < lineEnd; i++) {
      const c = source[i];
      if (c === "\\") {
        i++;
      } else if (c === "`") {
        let n = 1;
        while (source[i + n] === "`") n++;
        const close = new RegExp(`(?<!\`)\`{${n}}(?!\`)`).exec(source.slice(i + n, lineEnd));
        i += close ? n + close.index + n - 1 : n - 1;
      } else if (c === "h" && /^https?:\/\//.test(source.slice(i, i + 8))) {
        while (i + 1 < lineEnd && !/[\s)>\]]/.test(source[i + 1] ?? "")) i++;
      } else if (c === "$") {
        const found = inlineMathAt(source.slice(i, lineEnd));
        if (found) {
          out.push({ ...found, start: i, end: i + found.raw.length });
          i += found.raw.length - 1;
        } else if (source[i + 1] === "$") i++;
      }
    }
    at = lineEnd + 1;
  }
  return out;
}
