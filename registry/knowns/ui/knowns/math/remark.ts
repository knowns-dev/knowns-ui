/** @registry part-of="math" */
import { type Formula, findMath } from "./syntax";

/**
 * Formulas for react-markdown (or any remark pipeline). They are lifted out before the Markdown
 * is parsed, so `_`, `*` and `\` inside them are never read as Markdown, and put back as nodes
 * afterwards. Where the parser finds that a placeholder sits in code or an address, the written
 * text goes back instead.
 */

const OPEN = "\uE000";
const CLOSE = "\uE001";
const PLACEHOLDER = /\uE000(\d+)\uE001/g;

/** The source with each formula replaced by a placeholder (without inserting blank lines that split quotes). */
export function liftMath(source: string): { text: string; formulas: Formula[] } {
  const clean = source.replace(/[\uE000\uE001]/g, "");
  const found = findMath(clean);
  if (found.length === 0) return { text: clean, formulas: [] };
  let text = "";
  let at = 0;
  found.forEach((f, i) => {
    text += `${clean.slice(at, f.start)}${OPEN}${i}${CLOSE}`;
    at = f.end;
  });
  return { text: text + clean.slice(at), formulas: found };
}

interface RemarkNode {
  type: string;
  value?: string;
  url?: string;
  title?: string | null;
  alt?: string | null;
  children?: RemarkNode[];
  data?: { hName: string; hProperties: Record<string, string> };
}

/**
 * A remark plugin that puts lifted formulas back as `<span data-math="index">` elements (leaving
 * placeholders inside code blocks, inline code and URLs restored to their original text).
 */
export function remarkLiftedMath(formulas: readonly Formula[]) {
  const restore = (s: string) => s.replace(PLACEHOLDER, (_, i) => formulas[Number(i)]?.raw ?? "");
  const split = (value: string): RemarkNode[] =>
    value.split(PLACEHOLDER).flatMap((part, i): RemarkNode[] => {
      // Odd places are the placeholder numbers.
      if (i % 2 === 0) return part ? [{ type: "text", value: part }] : [];
      return [
        {
          type: "formula",
          data: { hName: "span", hProperties: { dataMath: part } },
          children: [],
        },
      ];
    });
  const walk = (node: RemarkNode) => {
    for (const key of ["url", "title", "alt"] as const) {
      const v = node[key];
      if (typeof v === "string") node[key] = restore(v);
    }
    if (node.type !== "text" && typeof node.value === "string") node.value = restore(node.value);
    if (!node.children) return;
    node.children = node.children.flatMap((child) => {
      if (child.type === "text" && child.value?.includes(OPEN)) return split(child.value);
      walk(child);
      return [child];
    });
  };
  return () => walk;
}
