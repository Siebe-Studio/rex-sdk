/**
 * The part of the Rex codemode tools that needs the SDK. `pi/index.ts` imports this module on the
 * first operation call, so pi's startup never loads the SDK, Effect, or the wire schemas.
 */
import type { AgentToolResult } from "@earendil-works/pi-coding-agent";
import type { Layer } from "effect";
import { rexSdkLayerFromOptions, type RexSdk } from "../src/index.ts";
import { rexToolOperations, type RexToolOperation } from "./rex-tool-operations.ts";
import {
  makeRexToolProgram,
  RexToolError,
  RexToolRuntime,
  toRexToolResult,
} from "./rex-tool-runtime.ts";

export { RexToolRuntime };

const EXTENSION_VERSION = "0.1.0";

/** The SDK Layer the tools use unless the caller supplies one. */
export function defaultRexSdkLayer(): Layer.Layer<RexSdk, unknown> {
  return rexSdkLayerFromOptions({
    client: { kind: "agent", name: "pi-rex-codemode", version: EXTENSION_VERSION },
  });
}

const operationsByName = new Map<string, RexToolOperation>(
  rexToolOperations.map((operation) => [operation.name, operation]),
);

function paramsObject(params: unknown): { readonly [key: string]: unknown } {
  return typeof params === "object" && params !== null ? { ...params } : {};
}

/** Runs the operation `name` (such as `terminals_writeLine`) on the shared runtime. */
export async function callRexToolOperation(
  runtime: RexToolRuntime,
  name: string,
  params: unknown,
  signal?: AbortSignal,
): Promise<AgentToolResult<undefined>> {
  const operation = operationsByName.get(name);
  if (operation === undefined) {
    throw new Error(
      `rex_${name} is in pi/generated/rex-tool-manifest.ts but not in rexToolOperations. Run \`vp run generate\`.`,
    );
  }
  const exit = await runtime.run(
    makeRexToolProgram(operation, paramsObject(params), runtime.marks),
    signal,
  );
  try {
    return toRexToolResult(exit);
  } catch (error) {
    // A configuration failure is cached by the runtime's Layer; rebuild it on the next call.
    if (error instanceof RexToolError && error.tag === "RexConfigurationError") {
      await runtime.dispose();
    }
    throw error;
  }
}
