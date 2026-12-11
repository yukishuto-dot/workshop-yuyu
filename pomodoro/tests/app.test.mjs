import assert from "node:assert/strict";
import { test } from "node:test";
import { mountTimer } from "../web/static/app.js";
import { loadSnapshot, snapshotKey } from "../web/static/storage.mjs";

function memoryStorage() {
  const entries = new Map();
  return {
    getItem: (key) => entries.get(key) ?? null,
    setItem: (key, value) => entries.set(key, value),
  };
}

function setupTimer({ storage = memoryStorage(), initialTime = 0 } = {}) {
  const page = new EventTarget();
  const ringProperties = new Map();
  const elements = {
    "timer-status": {},
    "timer-ring": { style: { setProperty: (name, value) => ringProperties.set(name, value) } },
    "timer-value": {},
    "timer-primary": new EventTarget(),
    "timer-reset": new EventTarget(),
    "completed-count": {},
    "focused-time": {},
    "storage-error": { hidden: true },
  };
  page.getElementById = (id) => elements[id];
  let nowMs = initialTime;
  const refresh = mountTimer(page, { now: () => nowMs, getStorage: () => storage });
  return {
    elements,
    ringProperties,
    page,
    refresh,
    setTime: (time) => { nowMs = time; },
  };
}

function click(button) {
  assert.equal(button.disabled, false);
  button.dispatchEvent(new Event("click"));
}

test("開始・一時停止・再開・リセットが画面の表示に反映される", () => {
  const { elements, ringProperties, refresh, setTime } = setupTimer();
  const primary = elements["timer-primary"];
  const reset = elements["timer-reset"];
  const value = elements["timer-value"];
  assert.equal(primary.textContent, "開始");
  assert.equal(reset.disabled, true);

  click(primary);
  assert.equal(primary.textContent, "一時停止");
  setTime(750_000);
  refresh();
  assert.equal(value.textContent, "12:30");
  assert.equal(ringProperties.get("--remaining"), "50%");

  click(primary);
  assert.equal(primary.textContent, "再開");
  setTime(2_000_000);
  refresh();
  assert.equal(value.textContent, "12:30");
  click(primary);
  setTime(2_001_000);
  refresh();
  assert.equal(value.textContent, "12:29");

  click(reset);
  assert.equal(primary.textContent, "開始");
  assert.equal(value.textContent, "25:00");
  assert.equal(ringProperties.get("--remaining"), "100%");
});

test("タブ復帰時に期限を確認し、次のモードは待機する", () => {
  const { elements, page, refresh, setTime } = setupTimer();
  const primary = elements["timer-primary"];
  click(primary);
  setTime(1_499_999);
  refresh();
  assert.equal(elements["timer-value"].textContent, "00:01");
  setTime(2_000_000);
  page.dispatchEvent(new Event("visibilitychange"));
  assert.equal(elements["timer-status"].textContent, "休憩（待機中）");
  assert.equal(elements["timer-value"].textContent, "05:00");
  assert.equal(primary.textContent, "開始");

  click(primary);
  setTime(2_300_000);
  refresh();
  assert.equal(elements["timer-status"].textContent, "作業（待機中）");
  assert.equal(elements["timer-value"].textContent, "25:00");
});

test("日付をまたぐ作業だけを完了日に計上し、日付変更時に表示を更新する", () => {
  const { elements, refresh, setTime } = setupTimer();
  const primary = elements["timer-primary"];
  const count = elements["completed-count"];
  const focused = elements["focused-time"];
  const start = new Date(2026, 0, 1, 23, 50).getTime();
  setTime(start);
  click(primary);
  setTime(start + 5 * 60_000);
  click(primary);
  setTime(start + 10 * 60_000);
  click(primary);
  setTime(start + 30 * 60_000);
  refresh();
  assert.equal(count.textContent, "1");
  assert.equal(focused.textContent, "25分");

  click(primary);
  setTime(start + 35 * 60_000);
  refresh();
  click(primary);
  click(elements["timer-reset"]);
  assert.equal(count.textContent, "1");
  assert.equal(focused.textContent, "25分");

  setTime(new Date(2026, 0, 3).getTime());
  refresh();
  assert.equal(count.textContent, "0");
  assert.equal(focused.textContent, "0分");
});

test("期限前の実行中タイマーと一時停止中の残り時間を再読み込みで復元する", () => {
  const storage = memoryStorage();
  const first = setupTimer({ storage });
  click(first.elements["timer-primary"]);
  const running = setupTimer({ storage, initialTime: 120_000 });
  assert.equal(running.elements["timer-primary"].textContent, "一時停止");
  assert.equal(running.elements["timer-value"].textContent, "23:00");
  click(running.elements["timer-primary"]);

  const paused = setupTimer({ storage, initialTime: 3_600_000 });
  assert.equal(paused.elements["timer-primary"].textContent, "再開");
  assert.equal(paused.elements["timer-value"].textContent, "23:00");
  assert.equal(paused.elements["completed-count"].textContent, "0");
});

test("期限切れを復元すると次の待機状態と作業1回を一緒に保存する", () => {
  const storage = memoryStorage();
  const start = new Date(2026, 0, 1, 12).getTime();
  const first = setupTimer({ storage, initialTime: start });
  click(first.elements["timer-primary"]);
  const { sessionId } = loadSnapshot(storage).timer;

  const restored = setupTimer({ storage, initialTime: start + 7_200_000 });
  assert.equal(restored.elements["timer-status"].textContent, "休憩（待機中）");
  assert.equal(restored.elements["completed-count"].textContent, "1");
  assert.deepEqual(loadSnapshot(storage), {
    timer: { mode: "rest", status: "idle" },
    history: [{ sessionId, completedAtMs: start + 1_500_000, focusedMs: 1_500_000 }],
  });
  const reloaded = setupTimer({ storage, initialTime: start + 10_800_000 });
  assert.equal(reloaded.elements["completed-count"].textContent, "1");
  assert.equal(reloaded.elements["timer-value"].textContent, "05:00");
});

test("翌日の再読み込みで検知した完了を前日に記録し、休憩リセットも復元する", () => {
  const storage = memoryStorage();
  const start = new Date(2026, 0, 1, 23, 30).getTime();
  const first = setupTimer({ storage, initialTime: start });
  click(first.elements["timer-primary"]);

  const nextDay = new Date(2026, 0, 2, 0, 5).getTime();
  const restored = setupTimer({ storage, initialTime: nextDay });
  assert.equal(restored.elements["completed-count"].textContent, "0");
  assert.equal(loadSnapshot(storage).history[0].completedAtMs, start + 1_500_000);
  click(restored.elements["timer-primary"]);
  click(restored.elements["timer-reset"]);

  const reloaded = setupTimer({ storage, initialTime: nextDay + 600_000 });
  assert.equal(reloaded.elements["timer-status"].textContent, "休憩（待機中）");
  assert.equal(reloaded.elements["completed-count"].textContent, "0");
  assert.equal(loadSnapshot(storage).history.length, 1);
});

test("壊れたデータを上書きせず、復元できないことを画面に通知する", () => {
  const storage = memoryStorage();
  storage.setItem(snapshotKey, "{");
  const { elements } = setupTimer({ storage });
  assert.equal(elements["storage-error"].hidden, false);
  assert.match(elements["storage-error"].textContent, /読み込めません/);
  assert.equal(elements["timer-primary"].disabled, true);
  assert.equal(elements["completed-count"].textContent, "—");
  assert.equal(storage.getItem(snapshotKey), "{");
});

test("書き込み失敗を通知し、次の操作で保存できたら通知を消す", () => {
  const storage = memoryStorage();
  const write = storage.setItem;
  storage.setItem = () => { throw new Error("Quota exceeded"); };
  const { elements, setTime } = setupTimer({ storage });
  click(elements["timer-primary"]);
  assert.equal(elements["storage-error"].hidden, false);
  assert.match(elements["storage-error"].textContent, /保存できません/);
  assert.equal(loadSnapshot(storage), null);

  storage.setItem = write;
  setTime(1_000);
  click(elements["timer-primary"]);
  assert.equal(elements["storage-error"].hidden, true);
  assert.equal(loadSnapshot(storage).timer.remainingMs, 1_499_000);
});
