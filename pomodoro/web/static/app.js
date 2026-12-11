import { localDayKey, recordCompletion, summarizeDay } from "./progress.mjs";
import { loadSnapshot, saveSnapshot } from "./storage.mjs";
import { advanceTimer, createTimer, durationsMs, remainingTimeMs, transition } from "./timer.mjs";

const primaryActions = { idle: "start", running: "pause", paused: "resume" };
const primaryLabels = { idle: "開始", running: "一時停止", paused: "再開" };
const modeLabels = { work: "作業", rest: "休憩" };
const statusLabels = { idle: "待機中", running: "実行中", paused: "一時停止中" };

function setText(element, text) {
  if (element.textContent !== text) {
    element.textContent = text;
  }
}

function formatFocusTime(focusedMs) {
  const minutes = Math.floor(focusedMs / 60_000);
  if (minutes < 60) {
    return `${minutes}分`;
  }
  const hours = `${Math.floor(minutes / 60)}時間`;
  return minutes % 60 === 0 ? hours : `${hours}${minutes % 60}分`;
}

export function mountTimer(page, { now = Date.now, getStorage = () => window.localStorage } = {}) {
  const status = page.getElementById("timer-status");
  const ring = page.getElementById("timer-ring");
  const value = page.getElementById("timer-value");
  const primary = page.getElementById("timer-primary");
  const reset = page.getElementById("timer-reset");
  const completed = page.getElementById("completed-count");
  const focused = page.getElementById("focused-time");
  const storageError = page.getElementById("storage-error");
  let storage;
  let snapshot;
  try {
    storage = getStorage();
    snapshot = loadSnapshot(storage);
  } catch {
    status.textContent = "タイマーを復元できません";
    value.textContent = "—";
    ring.style.setProperty("--remaining", "0%");
    primary.disabled = true;
    reset.disabled = true;
    completed.textContent = "—";
    focused.textContent = "—";
    storageError.textContent = "保存データを読み込めませんでした。ブラウザのストレージ設定を確認してください。";
    storageError.hidden = false;
    return null;
  }

  let { timer, history } = snapshot ?? { timer: createTimer(), history: [] };
  let displayedDay;
  let displayedHistory;

  function update(action) {
    const nowMs = now();
    const previousTimer = timer;
    const advanced = advanceTimer(timer, nowMs);
    // 期限を過ぎていたら、古い表示に対する操作より完了を優先する。
    if (advanced) {
      timer = advanced.timer;
      history = recordCompletion(history, advanced.completion);
    } else if (action) {
      const sessionId = action === "start"
        ? Array.from(crypto.getRandomValues(new Uint32Array(4)), (word) => word.toString(16).padStart(8, "0")).join("")
        : undefined;
      timer = transition(timer, action, nowMs, sessionId);
    }

    if (timer !== previousTimer) {
      try {
        saveSnapshot(storage, { timer, history });
        storageError.hidden = true;
      } catch {
        setText(storageError, "変更を保存できませんでした。ページを閉じたり再読み込みしたりすると、未保存の変更は失われます。");
        storageError.hidden = false;
      }
    }

    const remaining = remainingTimeMs(timer, nowMs);
    const seconds = Math.ceil(remaining / 1000);
    const minutesText = String(Math.floor(seconds / 60)).padStart(2, "0");
    const secondsText = String(seconds % 60).padStart(2, "0");

    setText(status, `${modeLabels[timer.mode]}（${statusLabels[timer.status]}）`);
    setText(value, `${minutesText}:${secondsText}`);
    ring.style.setProperty("--remaining", `${remaining / durationsMs[timer.mode] * 100}%`);
    setText(primary, primaryLabels[timer.status]);
    primary.disabled = false;
    reset.disabled = timer.status === "idle";

    const today = localDayKey(nowMs);
    if (today !== displayedDay || history !== displayedHistory) {
      const progress = summarizeDay(history, today);
      setText(completed, String(progress.count));
      setText(focused, formatFocusTime(progress.focusedMs));
      displayedDay = today;
      displayedHistory = history;
    }
  }

  const refresh = () => update();
  primary.addEventListener("click", () => update(primaryActions[timer.status]));
  reset.addEventListener("click", () => update("reset"));
  page.addEventListener("visibilitychange", refresh);
  refresh();
  return refresh;
}

if (typeof document !== "undefined") {
  const refresh = mountTimer(document);
  if (refresh) {
    window.setInterval(refresh, 250);
    window.addEventListener("pageshow", refresh);
  }
}
