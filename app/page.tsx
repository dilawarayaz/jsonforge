"use client";

import { useEffect, useMemo, useState } from "react";
import {
  analyzeJson,
  diffJson,
  formatBytes,
  formatJson,
  minifyJson,
  parseJson,
  sortKeysDeep,
  valueLabel,
  SAMPLES,
  SAMPLE_DIFF_A,
  SAMPLE_DIFF_B,
  type DiffEntry,
  type JsonStats,
} from "../lib/json";

type Mode = "format" | "diff";
type View = "pretty" | "tree";

const STORAGE_KEY = "jsonforge-last-input-v1";

// ---------------------------------------------------------------------------
// Syntax highlighting for formatted JSON
// ---------------------------------------------------------------------------

const TOKEN_RE =
  /("(?:\\.|[^"\\])*")(\s*:)?|(-?\d+\.?\d*(?:[eE][+-]?\d+)?)|\b(true|false)\b|\bnull\b/g;

function highlightJson(text: string) {
  const nodes: React.ReactNode[] = [];
  let last = 0;
  let m: RegExpExecArray | null;
  let i = 0;
  TOKEN_RE.lastIndex = 0;
  while ((m = TOKEN_RE.exec(text)) !== null) {
    if (m.index > last) nodes.push(text.slice(last, m.index));
    const [full, str, colon, num, bool] = m;
    if (str) {
      nodes.push(
        <span key={i++} className={colon ? "text-sky-700" : "text-emerald-700"}>
          {str}
        </span>
      );
      if (colon) nodes.push(colon);
    } else if (num) {
      nodes.push(
        <span key={i++} className="text-amber-600">
          {num}
        </span>
      );
    } else if (bool) {
      nodes.push(
        <span key={i++} className="text-violet-600">
          {bool}
        </span>
      );
    } else {
      nodes.push(
        <span key={i++} className="text-rose-600">
          {full}
        </span>
      );
    }
    last = m.index + full.length;
  }
  if (last < text.length) nodes.push(text.slice(last));
  return nodes;
}

// ---------------------------------------------------------------------------
// Collapsible tree view
// ---------------------------------------------------------------------------

function TreeNode({ name, value, depth }: { name: string; value: unknown; depth: number }) {
  const isObj = value !== null && typeof value === "object";
  const [open, setOpen] = useState(depth < 2);
  const entries = isObj ? Object.entries(value as Record<string, unknown>) : [];
  const label = Array.isArray(value)
    ? `Array[${value.length}]`
    : isObj
      ? `Object{${entries.length}}`
      : null;

  if (!isObj) {
    return (
      <div className="flex gap-2 py-0.5 font-mono text-sm">
        <span className="shrink-0 text-sky-700">{name}:</span>
        <span
          className={
            typeof value === "string"
              ? "text-emerald-700"
              : typeof value === "number"
                ? "text-amber-600"
                : typeof value === "boolean"
                  ? "text-violet-600"
                  : "text-rose-600"
          }
        >
          {typeof value === "string" ? `"${value}"` : String(value)}
        </span>
      </div>
    );
  }

  return (
    <div className="py-0.5">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className="flex items-center gap-1.5 rounded px-1 -ml-1 font-mono text-sm hover:bg-slate-100"
      >
        <span className="inline-block w-4 text-slate-400">{open ? "▾" : "▸"}</span>
        <span className="text-sky-700">{name}</span>
        <span className="text-slate-500">{label}</span>
        {!open && entries.length > 0 && (
          <span className="text-xs text-slate-400">… {entries.length} items</span>
        )}
      </button>
      {open && (
        <div className="ml-5 border-l border-slate-200 pl-3">
          {entries.length === 0 && (
            <div className="font-mono text-sm text-slate-400">empty</div>
          )}
          {entries.map(([k, v]) => (
            <TreeNode
              key={k}
              name={Array.isArray(value) ? `[${k}]` : k}
              value={v}
              depth={depth + 1}
            />
          ))}
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Main page
// ---------------------------------------------------------------------------

export default function Home() {
  const [mode, setMode] = useState<Mode>("format");
  const [input, setInput] = useState("");
  const [indent, setIndent] = useState(2);
  const [view, setView] = useState<View>("pretty");
  const [output, setOutput] = useState("");
  const [stats, setStats] = useState<JsonStats | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [errorLine, setErrorLine] = useState<number | null>(null);
  const [notice, setNotice] = useState("");
  const [parsed, setParsed] = useState<unknown>(undefined);
  const [hasParsed, setHasParsed] = useState(false);

  // Diff state
  const [diffA, setDiffA] = useState("");
  const [diffB, setDiffB] = useState("");
  const [diffs, setDiffs] = useState<DiffEntry[] | null>(null);
  const [diffError, setDiffError] = useState<string | null>(null);
  const [diffFilter, setDiffFilter] = useState<"all" | "added" | "removed" | "changed">("all");

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) setInput(saved);
    } catch {
      /* ignore */
    }
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, input);
    } catch {
      /* ignore */
    }
  }, [input]);

  const errorLineText = useMemo(() => {
    if (errorLine === null) return null;
    const lines = input.split("\n");
    return lines[errorLine - 1] ?? null;
  }, [errorLine, input]);

  function runTransform(fn: (v: unknown) => string, label: string) {
    const res = parseJson(input);
    if (!res.ok) {
      setError(res.error?.message ?? "Invalid JSON");
      setErrorLine(res.error?.line ?? null);
      setOutput("");
      setStats(null);
      setHasParsed(false);
      setNotice("");
      return;
    }
    setError(null);
    setErrorLine(null);
    const out = fn(res.value);
    setOutput(out);
    setParsed(res.value);
    setHasParsed(true);
    setStats(analyzeJson(res.value, out));
    setNotice(label);
  }

  function doFormat() {
    runTransform((v) => formatJson(v, indent), "Formatted ✓ Valid JSON");
  }
  function doMinify() {
    runTransform((v) => minifyJson(v), "Minified ✓ Valid JSON");
  }
  function doSortKeys() {
    runTransform((v) => formatJson(sortKeysDeep(v), indent), "Keys sorted A–Z ✓ Valid JSON");
  }
  function doValidate() {
    const res = parseJson(input);
    if (!res.ok) {
      setError(res.error?.message ?? "Invalid JSON");
      setErrorLine(res.error?.line ?? null);
      setOutput("");
      setStats(null);
      setHasParsed(false);
      setNotice("");
      return;
    }
    setError(null);
    setErrorLine(null);
    setOutput(formatJson(res.value, indent));
    setParsed(res.value);
    setHasParsed(true);
    setStats(analyzeJson(res.value, input));
    setNotice("Valid JSON ✓ No errors found");
  }

  async function copyText(text: string, label: string) {
    try {
      await navigator.clipboard.writeText(text);
      setNotice(`${label} copied to clipboard ✓`);
    } catch {
      setNotice("Copy failed — select the text manually.");
    }
  }

  function download(text: string, filename: string) {
    const blob = new Blob([text], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
    setNotice(`Downloaded ${filename} ✓`);
  }

  function loadSample(name: string) {
    const s = SAMPLES.find((x) => x.name === name);
    if (!s) return;
    setInput(s.json);
    setOutput("");
    setStats(null);
    setError(null);
    setErrorLine(null);
    setHasParsed(false);
    setNotice(`Loaded sample: ${s.label}`);
  }

  function loadDiffSamples() {
    setDiffA(SAMPLE_DIFF_A);
    setDiffB(SAMPLE_DIFF_B);
    setDiffs(null);
    setDiffError(null);
  }

  function runDiff() {
    const a = parseJson(diffA);
    const b = parseJson(diffB);
    if (!a.ok) {
      setDiffError(`JSON A is invalid: ${a.error?.message ?? ""}`);
      setDiffs(null);
      return;
    }
    if (!b.ok) {
      setDiffError(`JSON B is invalid: ${b.error?.message ?? ""}`);
      setDiffs(null);
      return;
    }
    setDiffError(null);
    setDiffs(diffJson(a.value, b.value));
  }

  const diffCounts = useMemo(() => {
    if (!diffs) return { added: 0, removed: 0, changed: 0 };
    return {
      added: diffs.filter((d) => d.kind === "added").length,
      removed: diffs.filter((d) => d.kind === "removed").length,
      changed: diffs.filter((d) => d.kind === "changed").length,
    };
  }, [diffs]);

  const shownDiffs = useMemo(() => {
    if (!diffs) return [];
    return diffFilter === "all" ? diffs : diffs.filter((d) => d.kind === diffFilter);
  }, [diffs, diffFilter]);

  return (
    <main className="min-h-screen">
      {/* Header */}
      <header className="bg-slate-900 text-white">
        <div className="mx-auto max-w-6xl px-4 py-10 sm:py-14">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-indigo-300">
            <span className="rounded bg-indigo-500/20 px-2 py-1">{"{ }"} Developer tool</span>
            <span>100% client-side · nothing uploaded</span>
          </div>
          <h1 className="mt-4 text-4xl font-extrabold tracking-tight sm:text-5xl">
            JSONForge
          </h1>
          <p className="mt-3 max-w-2xl text-lg text-slate-300">
            Format, validate, explore and compare JSON — with exact error locations,
            a collapsible tree view, and a proper diff that shows what actually changed.
          </p>
          <div className="mt-5 flex flex-wrap gap-2 text-sm">
            {["Exact error line + column", "Pretty / minify / sort keys", "Tree explorer", "JSON diff", "Copy & download"].map(
              (f) => (
                <span key={f} className="rounded-full bg-white/10 px-3 py-1 text-slate-200">
                  ✓ {f}
                </span>
              )
            )}
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-6xl px-4 py-8">
        {/* Mode tabs */}
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setMode("format")}
            className={`rounded-lg px-4 py-2 text-sm font-semibold ${
              mode === "format"
                ? "bg-indigo-600 text-white"
                : "bg-white text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50"
            }`}
          >
            Format &amp; Validate
          </button>
          <button
            type="button"
            onClick={() => setMode("diff")}
            className={`rounded-lg px-4 py-2 text-sm font-semibold ${
              mode === "diff"
                ? "bg-indigo-600 text-white"
                : "bg-white text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50"
            }`}
          >
            Compare / Diff
          </button>
        </div>

        {mode === "format" && (
          <>
            {/* Action bar */}
            <div className="mt-4 flex flex-wrap items-center gap-2 rounded-xl bg-white p-3 ring-1 ring-slate-200">
              <button onClick={doFormat} className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700">
                ✨ Format
              </button>
              <button onClick={doMinify} className="rounded-lg bg-slate-800 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-900">
                Minify
              </button>
              <button onClick={doSortKeys} className="rounded-lg bg-white px-4 py-2 text-sm font-semibold text-slate-700 ring-1 ring-slate-300 hover:bg-slate-50">
                Sort keys A–Z
              </button>
              <button onClick={doValidate} className="rounded-lg bg-white px-4 py-2 text-sm font-semibold text-slate-700 ring-1 ring-slate-300 hover:bg-slate-50">
                ✓ Validate only
              </button>
              <label className="ml-1 flex items-center gap-1 text-sm text-slate-600">
                Indent
                <select
                  value={indent}
                  onChange={(e) => setIndent(Number(e.target.value))}
                  className="rounded-md border border-slate-300 bg-white px-2 py-1.5 text-sm"
                >
                  <option value={2}>2 spaces</option>
                  <option value={4}>4 spaces</option>
                  <option value={1}>1 space</option>
                </select>
              </label>
              <span className="mx-1 hidden h-6 w-px bg-slate-200 sm:block" />
              <button onClick={() => copyText(input, "Input")} className="rounded-lg bg-white px-3 py-2 text-sm font-semibold text-slate-700 ring-1 ring-slate-300 hover:bg-slate-50">
                Copy input
              </button>
              <button
                onClick={() => {
                  setInput("");
                  setOutput("");
                  setStats(null);
                  setError(null);
                  setErrorLine(null);
                  setHasParsed(false);
                  setNotice("");
                }}
                className="rounded-lg bg-white px-3 py-2 text-sm font-semibold text-slate-700 ring-1 ring-slate-300 hover:bg-slate-50"
              >
                Clear
              </button>
              <span className="ml-auto flex items-center gap-1 text-sm text-slate-600">
                Try a sample:
                {SAMPLES.map((s) => (
                  <button
                    key={s.name}
                    onClick={() => loadSample(s.name)}
                    className="rounded-full bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
                  >
                    {s.label}
                  </button>
                ))}
              </span>
            </div>

            {notice && (
              <div className="mt-3 rounded-lg bg-emerald-50 px-4 py-2 text-sm font-medium text-emerald-800 ring-1 ring-emerald-200">
                {notice}
              </div>
            )}

            {/* Error box */}
            {error && (
              <div className="mt-3 rounded-xl bg-rose-50 p-4 ring-1 ring-rose-200">
                <p className="text-sm font-bold text-rose-800">✗ Invalid JSON</p>
                <p className="mt-1 font-mono text-sm text-rose-700">{error}</p>
                {errorLine !== null && (
                  <p className="mt-1 text-sm text-rose-700">
                    Error at <strong>line {errorLine}</strong>
                    {errorLineText !== null && (
                      <>
                        :{" "}
                        <code className="rounded bg-rose-100 px-1.5 py-0.5 font-mono text-xs">
                          {errorLineText.trim()}
                        </code>
                      </>
                    )}
                  </p>
                )}
                <p className="mt-2 text-xs text-rose-600">
                  Common culprits: a trailing comma, single quotes instead of double quotes,
                  an unquoted key, or a missing comma between items.
                </p>
              </div>
            )}

            {/* Stats */}
            {stats && (
              <div className="mt-4 grid grid-cols-3 gap-2 sm:grid-cols-6">
                {[
                  { label: "Size", value: formatBytes(stats.bytes) },
                  { label: "Lines", value: String(stats.lines) },
                  { label: "Total keys", value: String(stats.totalKeys) },
                  { label: "Max depth", value: String(stats.maxDepth) },
                  { label: "Objects", value: String(stats.objects) },
                  { label: "Arrays", value: String(stats.arrays) },
                ].map((s) => (
                  <div key={s.label} className="rounded-xl bg-white p-3 text-center ring-1 ring-slate-200">
                    <div className="text-lg font-bold text-slate-900">{s.value}</div>
                    <div className="text-xs text-slate-500">{s.label}</div>
                  </div>
                ))}
              </div>
            )}

            {/* Input / output */}
            <div className="mt-4 grid gap-4 lg:grid-cols-2">
              <section className="rounded-xl bg-white ring-1 ring-slate-200">
                <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
                  <h2 className="text-sm font-bold text-slate-800">Your JSON</h2>
                  <span className="text-xs text-slate-400">{input.length.toLocaleString()} chars</span>
                </div>
                <textarea
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder='Paste JSON here… e.g. {"name": "JSONForge", "version": 1}'
                  spellCheck={false}
                  className="h-[420px] w-full resize-y rounded-b-xl p-4 font-mono text-sm leading-relaxed text-slate-800 outline-none placeholder:text-slate-400"
                />
              </section>

              <section className="rounded-xl bg-white ring-1 ring-slate-200">
                <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
                  <div className="flex gap-1">
                    <button
                      onClick={() => setView("pretty")}
                      className={`rounded-md px-3 py-1 text-sm font-semibold ${view === "pretty" ? "bg-indigo-600 text-white" : "text-slate-600 hover:bg-slate-100"}`}
                    >
                      Pretty
                    </button>
                    <button
                      onClick={() => setView("tree")}
                      className={`rounded-md px-3 py-1 text-sm font-semibold ${view === "tree" ? "bg-indigo-600 text-white" : "text-slate-600 hover:bg-slate-100"}`}
                    >
                      Tree view
                    </button>
                  </div>
                  {output && (
                    <div className="flex gap-2">
                      <button onClick={() => copyText(output, "Formatted JSON")} className="rounded-md bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-200">
                        Copy
                      </button>
                      <button onClick={() => download(output, "formatted.json")} className="rounded-md bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-200">
                        Download .json
                      </button>
                    </div>
                  )}
                </div>
                <div className="h-[420px] overflow-auto p-4">
                  {!hasParsed && !error && (
                    <p className="text-sm text-slate-400">
                      Your formatted JSON will appear here. Paste JSON on the left and press
                      Format — or try one of the samples above.
                    </p>
                  )}
                  {hasParsed && view === "pretty" && (
                    <pre className="whitespace-pre-wrap break-words font-mono text-sm leading-relaxed text-slate-800">
                      {highlightJson(output)}
                    </pre>
                  )}
                  {hasParsed && view === "tree" && (
                    <TreeNode name="$" value={parsed} depth={0} />
                  )}
                </div>
              </section>
            </div>
          </>
        )}

        {mode === "diff" && (
          <>
            <div className="mt-4 flex flex-wrap items-center gap-2 rounded-xl bg-white p-3 ring-1 ring-slate-200">
              <button onClick={runDiff} className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700">
                ⇄ Compare JSONs
              </button>
              <button onClick={loadDiffSamples} className="rounded-lg bg-white px-4 py-2 text-sm font-semibold text-slate-700 ring-1 ring-slate-300 hover:bg-slate-50">
                Load sample pair
              </button>
              <button
                onClick={() => {
                  setDiffA("");
                  setDiffB("");
                  setDiffs(null);
                  setDiffError(null);
                }}
                className="rounded-lg bg-white px-4 py-2 text-sm font-semibold text-slate-700 ring-1 ring-slate-300 hover:bg-slate-50"
              >
                Clear both
              </button>
              <p className="ml-auto max-w-md text-xs text-slate-500">
                Paste two versions of the same JSON — an old API response and a new one,
                or a config before and after a change — and see exactly what was added,
                removed or changed.
              </p>
            </div>

            {diffError && (
              <div className="mt-3 rounded-lg bg-rose-50 px-4 py-2 text-sm font-medium text-rose-800 ring-1 ring-rose-200">
                {diffError}
              </div>
            )}

            <div className="mt-4 grid gap-4 lg:grid-cols-2">
              <section className="rounded-xl bg-white ring-1 ring-slate-200">
                <div className="border-b border-slate-200 px-4 py-3">
                  <h2 className="text-sm font-bold text-slate-800">JSON A — old / before</h2>
                </div>
                <textarea
                  value={diffA}
                  onChange={(e) => setDiffA(e.target.value)}
                  placeholder="Paste the first JSON here…"
                  spellCheck={false}
                  className="h-[300px] w-full resize-y rounded-b-xl p-4 font-mono text-sm leading-relaxed text-slate-800 outline-none placeholder:text-slate-400"
                />
              </section>
              <section className="rounded-xl bg-white ring-1 ring-slate-200">
                <div className="border-b border-slate-200 px-4 py-3">
                  <h2 className="text-sm font-bold text-slate-800">JSON B — new / after</h2>
                </div>
                <textarea
                  value={diffB}
                  onChange={(e) => setDiffB(e.target.value)}
                  placeholder="Paste the second JSON here…"
                  spellCheck={false}
                  className="h-[300px] w-full resize-y rounded-b-xl p-4 font-mono text-sm leading-relaxed text-slate-800 outline-none placeholder:text-slate-400"
                />
              </section>
            </div>

            {diffs !== null && (
              <section className="mt-4 rounded-xl bg-white p-4 ring-1 ring-slate-200">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-base font-bold text-slate-900">
                    {diffs.length === 0
                      ? "No differences — the two JSONs are identical ✓"
                      : `${diffs.length} difference${diffs.length === 1 ? "" : "s"} found`}
                  </h2>
                  <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-bold text-emerald-700">
                    +{diffCounts.added} added
                  </span>
                  <span className="rounded-full bg-rose-100 px-2.5 py-0.5 text-xs font-bold text-rose-700">
                    −{diffCounts.removed} removed
                  </span>
                  <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-bold text-amber-700">
                    ~{diffCounts.changed} changed
                  </span>
                  <span className="ml-auto flex gap-1">
                    {(["all", "added", "removed", "changed"] as const).map((f) => (
                      <button
                        key={f}
                        onClick={() => setDiffFilter(f)}
                        className={`rounded-md px-2.5 py-1 text-xs font-semibold capitalize ${
                          diffFilter === f ? "bg-indigo-600 text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                        }`}
                      >
                        {f}
                      </button>
                    ))}
                  </span>
                </div>

                {shownDiffs.length > 0 && (
                  <ul className="mt-3 space-y-2">
                    {shownDiffs.map((d, i) => (
                      <li
                        key={`${d.path}-${i}`}
                        className={`rounded-lg border-l-4 p-3 font-mono text-sm ${
                          d.kind === "added"
                            ? "border-emerald-500 bg-emerald-50"
                            : d.kind === "removed"
                              ? "border-rose-500 bg-rose-50"
                              : "border-amber-500 bg-amber-50"
                        }`}
                      >
                        <span
                          className={`mr-2 inline-block rounded px-1.5 py-0.5 text-[11px] font-bold uppercase ${
                            d.kind === "added"
                              ? "bg-emerald-600 text-white"
                              : d.kind === "removed"
                                ? "bg-rose-600 text-white"
                                : "bg-amber-500 text-white"
                          }`}
                        >
                          {d.kind}
                        </span>
                        <span className="font-bold text-slate-900">{d.path}</span>
                        {d.kind === "changed" && (
                          <span className="mt-1 block text-slate-700">
                            <span className="text-rose-600 line-through">{valueLabel(d.oldValue)}</span>
                            {"  →  "}
                            <span className="text-emerald-700">{valueLabel(d.newValue)}</span>
                          </span>
                        )}
                        {d.kind === "added" && (
                          <span className="mt-1 block text-emerald-700">{valueLabel(d.newValue)}</span>
                        )}
                        {d.kind === "removed" && (
                          <span className="mt-1 block text-rose-700">{valueLabel(d.oldValue)}</span>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
                {shownDiffs.length === 0 && diffs.length > 0 && (
                  <p className="mt-3 text-sm text-slate-500">No {diffFilter} differences.</p>
                )}
              </section>
            )}
          </>
        )}

        {/* How it works */}
        <section className="mt-10 grid gap-4 sm:grid-cols-3">
          <div className="rounded-xl bg-white p-5 ring-1 ring-slate-200">
            <h3 className="font-bold text-slate-900">1 · Paste</h3>
            <p className="mt-1 text-sm text-slate-600">
              Drop in any JSON — an API response, a config file, a package.json. It never
              leaves your browser.
            </p>
          </div>
          <div className="rounded-xl bg-white p-5 ring-1 ring-slate-200">
            <h3 className="font-bold text-slate-900">2 · Fix or explore</h3>
            <p className="mt-1 text-sm text-slate-600">
              Invalid JSON gets the exact line and a plain-English hint. Valid JSON can be
              formatted, minified, sorted or explored as a tree.
            </p>
          </div>
          <div className="rounded-xl bg-white p-5 ring-1 ring-slate-200">
            <h3 className="font-bold text-slate-900">3 · Compare</h3>
            <p className="mt-1 text-sm text-slate-600">
              Switch to the Diff tab to compare two versions — perfect for spotting what
              changed between API responses or config edits.
            </p>
          </div>
        </section>

        <footer className="mt-10 border-t border-slate-200 pt-6 pb-4 text-center text-sm text-slate-500">
          <p>
            JSONForge — built with Next.js, React, TypeScript &amp; Tailwind CSS. Free,
            no sign-up, no tracking, 100% client-side.
          </p>
          <p className="mt-1">
            <a className="text-indigo-600 hover:underline" href="https://github.com/dilawarayaz/jsonforge" target="_blank" rel="noreferrer">
              View source on GitHub
            </a>
          </p>
        </footer>
      </div>
    </main>
  );
}
