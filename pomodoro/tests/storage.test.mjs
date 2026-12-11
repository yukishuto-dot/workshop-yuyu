import assert from "node:assert/strict";
import { test } from "node:test";
import { loadSnapshot, saveSnapshot } from "../web/static/storage.mjs";

test("未保存はnullを返し、タイマーと履歴は1つの値として復元できる", () => {
  const entries = new Map();
  const storage = {
    getItem: (key) => entries.get(key) ?? null,
    setItem: (key, value) => entries.set(key, value),
  };
  assert.equal(loadSnapshot(storage), null);
  const snapshot = {
    timer: { mode: "rest", status: "paused", sessionId: "rest-1", remainingMs: 120_000 },
    history: [{ sessionId: "work-1", completedAtMs: 1_500_000, focusedMs: 1_500_000 }],
  };
  saveSnapshot(storage, snapshot);
  assert.equal(entries.size, 1);
  assert.deepEqual(loadSnapshot(storage), snapshot);
});

test("構文が壊れている場合も、状態や履歴に矛盾がある場合も復元しない", () => {
  const completion = { sessionId: "work-1", completedAtMs: 1_500_000, focusedMs: 1_500_000 };
  assert.throws(() => loadSnapshot({ getItem: () => "{" }), SyntaxError);
  assert.throws(() => loadSnapshot({ getItem: () => JSON.stringify({
    timer: { mode: "rest", status: "paused", sessionId: "rest-1", remainingMs: 300_001 },
    history: [completion],
  }) }), /Invalid timer snapshot/);
  assert.throws(() => loadSnapshot({ getItem: () => JSON.stringify({
    timer: { mode: "rest", status: "idle" },
    history: [completion, completion],
  }) }), /Invalid timer snapshot/);
});
