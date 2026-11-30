/**
 * Generates `pi/generated/rex-tool-manifest.ts`, the Rex codemode tools' registration data, from
 * the operation table in `pi/rex-tool-operations.ts` (see `pi/rex-tool-manifest.ts`).
 *
 * Usage: `node scripts/generate-rex-tool-manifest.ts [--check]`. With `--check`, the script writes
 * nothing and exits non-zero when the checked-in output is stale.
 */
import { Console, Effect, FileSystem } from "effect";
import { NodeFileSystem, NodeRuntime } from "@effect/platform-node";
import { join } from "node:path";
import { buildRexToolManifest, renderRexToolManifestModule } from "../pi/rex-tool-manifest.ts";
import { rexToolOperations } from "../pi/rex-tool-operations.ts";

const generateRexToolManifest = Effect.gen(function* () {
  const fileSystem = yield* FileSystem.FileSystem;
  const root = join(import.meta.dirname, "..");
  const output = renderRexToolManifestModule(buildRexToolManifest(rexToolOperations));
  const target = join(root, "pi/generated/rex-tool-manifest.ts");
  if (process.argv.includes("--check")) {
    const existing = yield* fileSystem.readFileString(target).pipe(Effect.orElseSucceed(() => ""));
    if (existing !== output) {
      return yield* Effect.fail(
        new Error(
          "pi/generated/rex-tool-manifest.ts is stale. Run `vp run generate` and commit the result.",
        ),
      );
    }
    yield* Console.log("Generated Rex tool manifest is up to date.");
    return;
  }
  yield* fileSystem.makeDirectory(join(root, "pi/generated"), { recursive: true });
  yield* fileSystem.writeFileString(target, output);
  yield* Console.log(`Wrote ${target}`);
});

NodeRuntime.runMain(generateRexToolManifest.pipe(Effect.provide(NodeFileSystem.layer)));
