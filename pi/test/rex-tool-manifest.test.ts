/**
 * The generated manifest pi registers at startup must match the operation table, and pi's
 * startup import graph must not reach the SDK or Effect (see `pi/rex-tool-manifest.ts`).
 */
import { readFileSync } from "node:fs";
import { dirname, join, normalize } from "node:path";
import { expect, test } from "vite-plus/test";
import { rexToolManifest } from "../generated/rex-tool-manifest.ts";
import { buildRexToolManifest } from "../rex-tool-manifest.ts";
import { rexToolOperations } from "../rex-tool-operations.ts";

const piDirectory = join(import.meta.dirname, "..");

test("pi/generated/rex-tool-manifest.ts matches rexToolOperations (else run `vp run generate`)", () => {
  const built: unknown = JSON.parse(JSON.stringify(buildRexToolManifest(rexToolOperations)));
  expect(rexToolManifest).toEqual(built);
});

/** Static `import`/`export ... from` specifiers; type-only imports are erased and skipped. */
function staticImports(path: string): string[] {
  const source = readFileSync(path, "utf8");
  return [...source.matchAll(/^(?:import|export)(?!\s+type\b)[^;]*?\sfrom\s+"([^"]+)"/gm)].flatMap(
    (match) => (match[1] === undefined ? [] : [match[1]]),
  );
}

/** Every file and package reachable from an entry point through static imports. */
function startupImportGraph(entry: string): { files: Set<string>; packages: Set<string> } {
  const files = new Set<string>();
  const packages = new Set<string>();
  const visit = (path: string) => {
    if (files.has(path)) return;
    files.add(path);
    for (const specifier of staticImports(path)) {
      if (specifier.startsWith(".")) visit(normalize(join(dirname(path), specifier)));
      else packages.add(specifier);
    }
  };
  visit(entry);
  return { files, packages };
}

test("loading the pi extension does not statically import the SDK or Effect", () => {
  const { files, packages } = startupImportGraph(join(piDirectory, "index.ts"));
  const sdkDirectory = normalize(join(piDirectory, "../src"));

  expect([...files].filter((file) => file.startsWith(sdkDirectory))).toEqual([]);
  expect([...packages].filter((name) => name === "effect" || name.startsWith("effect/"))).toEqual(
    [],
  );
  expect(files.has(join(piDirectory, "generated/rex-tool-manifest.ts"))).toBe(true);
});
