/** @registry part-of="file-result" */
/** Pure helpers for FileResult: the kind of a file from its name and a short size. No React. */

export type FileKind = "pdf" | "sheet" | "doc" | "slides" | "image" | "archive" | "code" | "text" | "file";

const BY_EXT: Record<string, FileKind> = {
  pdf: "pdf",
  csv: "sheet", tsv: "sheet", xls: "sheet", xlsx: "sheet", ods: "sheet", numbers: "sheet",
  doc: "doc", docx: "doc", odt: "doc", rtf: "doc", pages: "doc",
  ppt: "slides", pptx: "slides", key: "slides", odp: "slides",
  png: "image", jpg: "image", jpeg: "image", gif: "image", webp: "image", svg: "image", avif: "image", heic: "image",
  zip: "archive", gz: "archive", tar: "archive", "7z": "archive", rar: "archive",
  js: "code", ts: "code", tsx: "code", json: "code", py: "code", sql: "code", html: "code", css: "code", yaml: "code", yml: "code",
  txt: "text", md: "text", log: "text",
};

/** The extension of a file name, lower case, without the dot ("" when there is none). */
export function extensionOf(name: string): string {
  const base = name.split(/[\\/]/).pop() ?? name;
  const dot = base.lastIndexOf(".");
  return dot > 0 ? base.slice(dot + 1).toLowerCase() : "";
}

/** The kind of a file from its name. Unknown extensions are "file". */
export function fileKindOf(name: string): FileKind {
  return BY_EXT[extensionOf(name)] ?? "file";
}

/** The short label on the tile: the extension in capitals (at most four letters), or FILE. */
export function kindLabel(name: string): string {
  const ext = extensionOf(name);
  return ext && ext.length <= 4 ? ext.toUpperCase() : "FILE";
}

/** Bytes as a short size: "820 B", "184 KB", "2.4 MB", "1.1 GB". 1 KB is 1000 bytes, as file browsers show it. */
export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return "";
  if (bytes < 1000) return `${Math.round(bytes)} B`;
  const units = ["KB", "MB", "GB", "TB"];
  let v = bytes / 1000;
  let u = 0;
  while (v >= 1000 && u < units.length - 1) {
    v /= 1000;
    u++;
  }
  return `${v >= 10 || u === 0 ? Math.round(v) : Math.round(v * 10) / 10} ${units[u]}`;
}
