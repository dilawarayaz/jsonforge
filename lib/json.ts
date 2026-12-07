// JSONForge core engine — pure functions, fully client-side.
// Parsing with precise error location, formatting, sorting, stats and diff.

export interface JsonError {
  message: string;
  position: number | null;
  line: number | null;
  column: number | null;
}

export interface ParseResult {
  ok: boolean;
  value?: unknown;
  error?: JsonError;
}

/** Extract the character position from a V8 JSON.parse error message. */
function extractPosition(message: string): number | null {
  const m = message.match(/position (\d+)/);
  if (m) return parseInt(m[1], 10);
  const m2 = message.match(/at line (\d+) column (\d+)/);
  if (m2) return null; // handled by caller via line/col if present
  return null;
}

export function parseJson(text: string): ParseResult {
  if (!text.trim()) {
    return {
      ok: false,
      error: {
        message: "Input is empty — paste some JSON first.",
        position: null,
        line: null,
        column: null,
      },
    };
  }
  try {
    const value = JSON.parse(text);
    return { ok: true, value };
  } catch (e) {
    const raw = e instanceof Error ? e.message : String(e);
    const position = extractPosition(raw);
    let line: number | null = null;
    let column: number | null = null;
    if (position !== null) {
      const before = text.slice(0, position);
      line = before.split("\n").length;
      const lastNl = before.lastIndexOf("\n");
      column = position - lastNl;
    }
    return {
      ok: false,
      error: { message: cleanMessage(raw), position, line, column },
    };
  }
}

function cleanMessage(raw: string): string {
  // V8 messages are like "Unexpected token } in JSON at position 42"
  return raw.replace(/\s+in JSON at position \d+$/i, "").trim();
}

export function formatJson(value: unknown, indent: number | string): string {
  return JSON.stringify(value, null, indent);
}

export function minifyJson(value: unknown): string {
  return JSON.stringify(value);
}

export function sortKeysDeep(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(sortKeysDeep);
  if (value !== null && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const key of Object.keys(value as Record<string, unknown>).sort()) {
      out[key] = sortKeysDeep((value as Record<string, unknown>)[key]);
    }
    return out;
  }
  return value;
}

export interface JsonStats {
  valid: boolean;
  bytes: number;
  lines: number;
  totalKeys: number;
  maxDepth: number;
  nodeCount: number;
  arrays: number;
  objects: number;
  strings: number;
  numbers: number;
  booleans: number;
  nulls: number;
}

export function analyzeJson(value: unknown, text: string): JsonStats {
  let totalKeys = 0;
  let maxDepth = 0;
  let nodeCount = 0;
  let arrays = 0;
  let objects = 0;
  let strings = 0;
  let numbers = 0;
  let booleans = 0;
  let nulls = 0;

  function walk(v: unknown, depth: number): void {
    nodeCount++;
    if (depth > maxDepth) maxDepth = depth;
    if (Array.isArray(v)) {
      arrays++;
      v.forEach((item) => walk(item, depth + 1));
    } else if (v !== null && typeof v === "object") {
      objects++;
      const entries = Object.entries(v as Record<string, unknown>);
      totalKeys += entries.length;
      entries.forEach(([, val]) => walk(val, depth + 1));
    } else if (typeof v === "string") strings++;
    else if (typeof v === "number") numbers++;
    else if (typeof v === "boolean") booleans++;
    else if (v === null) nulls++;
  }
  walk(value, 1);

  return {
    valid: true,
    bytes: new TextEncoder().encode(text).length,
    lines: text.split("\n").length,
    totalKeys,
    maxDepth,
    nodeCount,
    arrays,
    objects,
    strings,
    numbers,
    booleans,
    nulls,
  };
}

export function formatBytes(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / (1024 * 1024)).toFixed(2)} MB`;
}

// ---------------------------------------------------------------------------
// Diff
// ---------------------------------------------------------------------------

export type DiffKind = "added" | "removed" | "changed";

export interface DiffEntry {
  path: string;
  kind: DiffKind;
  oldValue?: unknown;
  newValue?: unknown;
}

function valueLabel(v: unknown): string {
  if (v === undefined) return "—";
  if (typeof v === "string") return `"${v.length > 60 ? v.slice(0, 60) + "…" : v}"`;
  if (v === null) return "null";
  if (Array.isArray(v)) return `Array[${v.length}]`;
  if (typeof v === "object") return `Object{${Object.keys(v as object).length}}`;
  return String(v);
}

export function diffJson(a: unknown, b: unknown): DiffEntry[] {
  const out: DiffEntry[] = [];

  function walk(x: unknown, y: unknown, path: string): void {
    const xObj = x !== null && typeof x === "object";
    const yObj = y !== null && typeof y === "object";
    if (xObj && yObj) {
      const xKeys = Object.keys(x as Record<string, unknown>);
      const yKeys = Object.keys(y as Record<string, unknown>);
      const xIsArr = Array.isArray(x);
      const yIsArr = Array.isArray(y);
      if (xIsArr !== yIsArr) {
        out.push({ path: path || "$", kind: "changed", oldValue: x, newValue: y });
        return;
      }
      for (const k of xKeys) {
        const childPath = xIsArr
          ? `${path}[${k}]`
          : path
            ? `${path}.${k}`
            : k;
        if (!Object.prototype.hasOwnProperty.call(y, k)) {
          out.push({ path: childPath, kind: "removed", oldValue: (x as Record<string, unknown>)[k] });
        } else {
          walk((x as Record<string, unknown>)[k], (y as Record<string, unknown>)[k], childPath);
        }
      }
      for (const k of yKeys) {
        const childPath = yIsArr
          ? `${path}[${k}]`
          : path
            ? `${path}.${k}`
            : k;
        if (!Object.prototype.hasOwnProperty.call(x, k)) {
          out.push({ path: childPath, kind: "added", newValue: (y as Record<string, unknown>)[k] });
        }
      }
      return;
    }
    if (x !== y) {
      out.push({ path: path || "$", kind: "changed", oldValue: x, newValue: y });
    }
  }

  walk(a, b, "");
  return out;
}

export { valueLabel };

// ---------------------------------------------------------------------------
// Samples
// ---------------------------------------------------------------------------

export const SAMPLES: { name: string; label: string; json: string }[] = [
  {
    name: "api",
    label: "API response",
    json: `{
  "user": {
    "id": 42,
    "name": "Dilawar Ayaz",
    "email": "dilawarfullstack@gmail.com",
    "role": "full-stack-developer",
    "active": true,
    "skills": ["Next.js", "TypeScript", "Node.js", "Supabase"],
    "address": { "city": "Rahim Yar Khan", "country": "Pakistan", "zip": "64200" },
    "lastLogin": "2026-12-07T17:10:00Z",
    "loginCount": 128,
    "premium": false,
    "notes": null
  },
  "meta": { "requestId": "req_9f31ac", "tookMs": 41, "cached": false }
}`,
  },
  {
    name: "config",
    label: "App config",
    json: `{
  "app": { "name": "JSONForge", "version": "1.0.0", "debug": false },
  "theme": { "mode": "dark", "accent": "#4f46e5", "fontSize": 14 },
  "features": ["format", "validate", "diff", "tree-view"],
  "limits": { "maxSizeKB": 512, "maxDepth": 32 },
  "servers": [
    { "host": "api.example.com", "port": 443, "tls": true },
    { "host": "cache.example.com", "port": 6379, "tls": false }
  ]
}`,
  },
  {
    name: "broken",
    label: "Broken JSON (try me)",
    json: `{
  "name": "JSONForge",
  "version": 1.0.0,
  "features": ["format", "validate", "diff",],
  "active": true
}`,
  },
];

export const SAMPLE_DIFF_A = `{
  "name": "Dilawar Ayaz",
  "role": "Frontend Developer",
  "salary": 150000,
  "skills": ["React", "Next.js"],
  "remote": false,
  "city": "Rahim Yar Khan"
}`;

export const SAMPLE_DIFF_B = `{
  "name": "Dilawar Ayaz",
  "role": "Full Stack Developer",
  "salary": 200000,
  "skills": ["React", "Next.js", "Node.js"],
  "remote": true,
  "country": "Pakistan"
}`;
