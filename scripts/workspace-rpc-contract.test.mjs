import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const SOURCE_EXTENSIONS = new Set([".ts", ".tsx", ".js", ".jsx", ".mjs"]);

// Literal client.rpc("name", ...) calls and direct
// /workspace-api/rest/v1/rpc/name fetches. The fn literal pattern covers
// helpers such as buildSaveRpcCall that return the name for a dynamic
// client.rpc(call.fn, ...) invocation.
const RPC_PATTERNS = [
  /\.rpc\(\s*["'`]([a-z][a-z0-9_]*)["'`]/g,
  /\/rest\/v1\/rpc\/([a-z][a-z0-9_]*)/g,
  /\bfn:\s*["'`]([a-z][a-z0-9_]*)["'`]/g,
];

export function extractRpcNames(source) {
  const names = new Set();
  for (const pattern of RPC_PATTERNS) {
    for (const match of source.matchAll(pattern)) names.add(match[1]);
  }
  return names;
}

export function extractExposedRpcNames(configureSource) {
  const names = new Set();
  for (const match of configureSource.matchAll(/rest\/v1\/rpc\/([a-z][a-z0-9_]*)/g)) {
    names.add(match[1]);
  }
  return names;
}

function sourceFiles(dir) {
  const files = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) files.push(...sourceFiles(path));
    else if ([...SOURCE_EXTENSIONS].some((ext) => entry.name.endsWith(ext))) files.push(path);
  }
  return files;
}

test("extractRpcNames finds literal, path and fn style calls", () => {
  const source = [
    'client.rpc("workspace_join");',
    "client.rpc('workspace_transition', {});",
    'fetch("/workspace-api/rest/v1/rpc/search_live_programs");',
    'return { fn: "workspace_save", args };',
    "client.rpc(dynamicName, {});",
  ].join("\n");
  assert.deepEqual(
    [...extractRpcNames(source)].sort(),
    ["search_live_programs", "workspace_join", "workspace_save", "workspace_transition"],
  );
});

test("extractExposedRpcNames reads only rpc routes", () => {
  const source = '"rest/v1/workspace_members", "rest/v1/rpc/workspace_join"';
  assert.deepEqual([...extractExposedRpcNames(source)], ["workspace_join"]);
});

test("every RPC called from apps/web is exposed by configure-workspace-host", () => {
  const called = new Map();
  for (const file of sourceFiles(join(root, "apps/web/src"))) {
    for (const name of extractRpcNames(readFileSync(file, "utf8"))) {
      if (!called.has(name)) called.set(name, file.slice(root.length));
    }
  }
  assert.ok(called.size > 0, "expected to discover RPC calls in apps/web/src");

  const exposed = extractExposedRpcNames(
    readFileSync(join(root, "scripts/configure-workspace-host.mjs"), "utf8"),
  );
  const missing = [...called.entries()]
    .filter(([name]) => !exposed.has(name))
    .map(([name, file]) => `${name} (called in ${file})`);
  assert.deepEqual(
    missing,
    [],
    `RPC names missing from exposed in scripts/configure-workspace-host.mjs: ${missing.join(", ")}`,
  );
});
