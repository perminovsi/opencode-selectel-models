import assert from "node:assert/strict";
import { test } from "node:test";
import { setupUI } from "./ui.ts";

test("TUI commands call RPC at the current location, sync models and show a dialog", async () => {
  const location = { directory: "/test/project" };
  const calls: string[] = [];
  const dialogs: string[] = [];
  let commands: { slash: { name: string }; run: () => Promise<void> }[] = [];
  const reply = { refreshing: false, metadataModels: 10, providers: { selectel: { models: 334, cached: false, missingMetadata: [] } } };
  const rpcCall = (name: string) => async (_input: unknown, options: { location: unknown }) => {
    assert.deepEqual(options.location, location); calls.push(name); return reply;
  };
  const cleanup = setupUI({
    client: { rpc: () => ({ refresh: rpcCall("refresh"), status: rpcCall("status") }) },
    data: { location: { default: () => location, model: { sync: async (value: unknown) => { assert.equal(value, location); calls.push("sync"); } } } },
    keymap: { layer: (factory: () => { commands: typeof commands }) => { commands = factory().commands; } },
    ui: { dialog: { alert: async ({ message }: { message: string }) => { dialogs.push(message); } }, toast: { show: () => assert.fail("Unexpected error") } },
  } as unknown as Parameters<typeof setupUI>[0]);
  try {
    assert.deepEqual(commands.map((command) => command.slash.name), ["selectel-models-update", "selectel-models-status"]);
    await commands[0].run();
    await commands[1].run();
    assert.deepEqual(calls, ["status", "refresh", "sync", "status", "sync"]);
    assert.equal(dialogs.length, 2);
    assert.match(dialogs[0], /334 моделей/);
  } finally {
    cleanup();
  }
});

test("TUI warns once at startup when the catalog is stale", async () => {
  const location = { directory: "/test/project" };
  const toasts: { message: string; variant?: string }[] = [];
  const reply = { refreshing: false, metadataModels: 10, stale: true, providers: { selectel: { models: 334, cached: true, missingMetadata: [] } } };
  const cleanup = setupUI({
    client: { rpc: () => ({ status: async () => reply, refresh: async () => reply }) },
    data: { location: { default: () => location, model: { sync: async () => {} } } },
    keymap: { layer: () => {} },
    ui: { dialog: { alert: async () => {} }, toast: { show: (options: { message: string; variant?: string }) => { toasts.push(options); } } },
  } as unknown as Parameters<typeof setupUI>[0]);
  try {
    await new Promise((resolve) => setImmediate(resolve));
    assert.equal(toasts.length, 1);
    assert.equal(toasts[0].variant, "warning");
    assert.match(toasts[0].message, /давно не обновлялся/);
  } finally {
    cleanup();
  }
});
