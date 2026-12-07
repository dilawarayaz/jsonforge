// Unit tests for lib/json.ts — run with: npx tsx test-lib.mts
import {
  analyzeJson,
  diffJson,
  formatJson,
  minifyJson,
  parseJson,
  sortKeysDeep,
  SAMPLE_DIFF_A,
  SAMPLE_DIFF_B,
  SAMPLES,
} from "./lib/json";

let passed = 0;
let failed = 0;

function check(name: string, cond: boolean, extra?: string) {
  if (cond) {
    passed++;
    console.log(`  PASS ${name}`);
  } else {
    failed++;
    console.log(`  FAIL ${name}${extra ? " — " + extra : ""}`);
  }
}

// --- Parsing ---
const ok = parseJson('{"a": 1, "b": [1,2,3]}');
check("valid JSON parses", ok.ok === true && (ok.value as any).a === 1);

const broken = parseJson('{\n  "name": "x",\n  "version": 1.0.0,\n}');
check("broken JSON fails", broken.ok === false);
check(
  "broken JSON reports line 3",
  broken.error?.line === 3,
  `got line ${broken.error?.line}, msg: ${broken.error?.message}`
);

const trailing = parseJson('{"a": 1,}');
check("trailing comma fails", trailing.ok === false);

const empty = parseJson("   ");
check("empty input fails with message", empty.ok === false && !!empty.error?.message);

const prim = parseJson('"hello"');
check("primitive JSON parses", prim.ok === true && prim.value === "hello");

// --- Formatting / minify / sort ---
const v = { b: 2, a: { d: 4, c: 3 }, arr: [3, 1] };
check("format 2-space", formatJson(v, 2) === JSON.stringify(v, null, 2));
check("format 4-space", formatJson(v, 4).includes('    "b"'));
check("minify removes whitespace", minifyJson(v) === JSON.stringify(v));
const sorted = sortKeysDeep(v) as any;
check(
  "sort keys recursive",
  JSON.stringify(Object.keys(sorted)) === '["a","arr","b"]' &&
    JSON.stringify(Object.keys(sorted.a)) === '["c","d"]'
);
check("sort keeps array order", JSON.stringify((sorted as any).arr) === "[3,1]");

// --- Stats ---
const stats = analyzeJson({ a: 1, b: { c: [1, 2, "x"], d: null, e: true } }, "{}");
check("stats total keys", stats.totalKeys === 5, `got ${stats.totalKeys}`);
check("stats max depth", stats.maxDepth === 4, `got ${stats.maxDepth}`);
check("stats objects", stats.objects === 2, `got ${stats.objects}`);
check("stats arrays", stats.arrays === 1, `got ${stats.arrays}`);
check("stats strings", stats.strings === 1, `got ${stats.strings}`);
check("stats numbers", stats.numbers === 3, `got ${stats.numbers}`);
check("stats nulls", stats.nulls === 1, `got ${stats.nulls}`);
check("stats booleans", stats.booleans === 1, `got ${stats.booleans}`);

// --- Diff ---
const a = parseJson(SAMPLE_DIFF_A).value;
const b = parseJson(SAMPLE_DIFF_B).value;
const diffs = diffJson(a, b);
const kinds = diffs.map((d) => `${d.path}:${d.kind}`).sort();
check(
  "sample diff finds 6 changes",
  diffs.length === 6,
  `got ${diffs.length}: ${kinds.join(", ")}`
);
check("diff detects changed role", diffs.some((d) => d.path === "role" && d.kind === "changed"));
check("diff detects changed salary", diffs.some((d) => d.path === "salary" && d.kind === "changed"));
check("diff detects added country", diffs.some((d) => d.path === "country" && d.kind === "added"));
check("diff detects removed city", diffs.some((d) => d.path === "city" && d.kind === "removed"));
check("diff detects changed remote", diffs.some((d) => d.path === "remote" && d.kind === "changed"));
check(
  "diff detects added array item",
  diffs.some((d) => d.path === "skills[2]" && d.kind === "added"),
  kinds.join(", ")
);

const identical = diffJson({ x: 1 }, { x: 1 });
check("identical JSONs have no diff", identical.length === 0);

const nested = diffJson({ a: { b: { c: 1 } } }, { a: { b: { c: 2 } } });
check(
  "nested change path is dotted",
  nested.length === 1 && nested[0].path === "a.b.c" && nested[0].kind === "changed",
  JSON.stringify(nested)
);

const typeChange = diffJson({ a: [1, 2] }, { a: { x: 1 } });
check("array→object is one change", typeChange.length === 1 && typeChange[0].kind === "changed");

// --- Samples parse ---
for (const s of SAMPLES) {
  const r = parseJson(s.json);
  if (s.name === "broken") {
    check(`sample "${s.label}" is invalid as intended`, r.ok === false);
  } else {
    check(`sample "${s.label}" parses`, r.ok === true);
  }
}

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
