// Run with: npm test  (Node's built-in test runner + native TS type stripping)
import { test } from "node:test";
import assert from "node:assert/strict";

const store = new Map<string, string>();
globalThis.localStorage = {
  getItem: (k: string) => store.get(k) ?? null,
  setItem: (k: string, v: string) => void store.set(k, v),
} as Storage;

const { api, config, LimitError, NetworkError } = await import("./api.ts");
config.delayMs = 0;
config.failRate = 0;

const input = { title: "t", dueDate: "2026-12-31", status: "todo" as const };

test("spaces are isolated", async () => {
  store.clear();
  await api.create("personal", input);
  assert.equal((await api.list("personal")).length, 1);
  assert.equal((await api.list("team")).length, 0);
});

test("6th task in a space is rejected", async () => {
  store.clear();
  for (let i = 0; i < 5; i++) await api.create("team", input);
  await assert.rejects(api.create("team", input), LimitError);
  assert.equal((await api.list("personal")).length, 0); // other space still has room
});

test("update and remove persist", async () => {
  store.clear();
  const t = await api.create("personal", input);
  await api.update("personal", t.id, { status: "done" });
  assert.equal((await api.list("personal"))[0].status, "done");
  await api.remove("personal", t.id);
  assert.equal((await api.list("personal")).length, 0);
});

test("failures surface as NetworkError and don't write", async () => {
  store.clear();
  config.random = () => 0; // below failRate
  config.failRate = 0.2;
  await assert.rejects(api.create("personal", input), NetworkError);
  config.random = Math.random;
  config.failRate = 0;
  assert.equal((await api.list("personal")).length, 0);
});
