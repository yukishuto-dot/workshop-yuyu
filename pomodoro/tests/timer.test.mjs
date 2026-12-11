import assert from "node:assert/strict";
import { test } from "node:test";
import { advanceTimer, createTimer, remainingTimeMs, transition } from "../web/static/timer.mjs";

test("更新間隔ではなく終了予定時刻から残り時間を計算する", () => {
  const timer = transition(createTimer(), "start", 1000, "work-1");
  assert.equal(remainingTimeMs(timer, 1000), 25 * 60_000);
  assert.equal(remainingTimeMs(timer, 61_250), 25 * 60_000 - 60_250);
  assert.equal(remainingTimeMs(timer, 2_000_000), 0);
});

test("一時停止中は残り時間が減らず、再開は残り時間から続く", () => {
  const running = transition(createTimer(), "start", 0, "work-1");
  const paused = transition(running, "pause", 60_250);
  assert.equal(remainingTimeMs(paused, 1_000_000), 1_439_750);
  const resumed = transition(paused, "resume", 1_000_000);
  assert.equal(remainingTimeMs(resumed, 1_000_750), 1_439_000);
  assert.equal(advanceTimer(resumed, 2_500_000).completion.sessionId, "work-1");
});

test("リセットすると初期時間に戻り、以前の期限は無効になる", () => {
  const running = transition(createTimer("rest"), "start", 0, "rest-1");
  const reset = transition(running, "reset", 60_000);
  assert.equal(reset.status, "idle");
  assert.equal(remainingTimeMs(reset, 2_000_000), 300_000);
  assert.equal(advanceTimer(reset, 2_000_000), null);
});

test("作業は期限ちょうどで完了し、休憩は自動で開始しない", () => {
  const running = transition(createTimer(), "start", 0, "work-1");
  assert.equal(advanceTimer(running, 1_499_999), null);
  const result = advanceTimer(running, 1_500_000);
  assert.deepEqual(result.completion, {
    sessionId: "work-1", completedAtMs: 1_500_000, focusedMs: 1_500_000,
  });
  assert.equal(result.timer.status, "idle");
  assert.equal(remainingTimeMs(result.timer, 12_000_000), 300_000);
  assert.equal(advanceTimer(result.timer, 12_000_000), null);
});

test("期限を大きく過ぎた休憩が完了しても作業の実績は発生しない", () => {
  const resting = transition(createTimer("rest"), "start", 0, "rest-1");
  const result = advanceTimer(resting, 12_000_000);
  assert.equal(result.completion, null);
  assert.equal(result.timer.status, "idle");
  assert.equal(remainingTimeMs(result.timer, 12_000_000), 1_500_000);
});
