import assert from "node:assert/strict";
import { test } from "node:test";
import { recordCompletion, summarizeDay } from "../web/static/progress.mjs";

test("指定した完了日だけの件数と集中時間を合計する", () => {
  const history = [
    { sessionId: "yesterday", completedAtMs: 99, focusedMs: 1_500_000 },
    { sessionId: "first", completedAtMs: 100, focusedMs: 1_500_000 },
    { sessionId: "second", completedAtMs: 110, focusedMs: 1_500_000 },
  ];
  const dayKey = (timeMs) => timeMs < 100 ? "yesterday" : "today";
  assert.deepEqual(summarizeDay(history, "today", dayKey), { count: 2, focusedMs: 3_000_000 });
});

test("同じセッションの完了を受け取っても重複計上しない", () => {
  const completion = { sessionId: "first", completedAtMs: 100, focusedMs: 1_500_000 };
  const history = recordCompletion([], completion);
  assert.deepEqual(recordCompletion(history, { ...completion }), [completion]);
});
