import { durationsMs } from "./timer.mjs";

export const snapshotKey = "pomodoro.snapshot.v1";

function isSessionId(value) {
  return typeof value === "string" && value.length > 0;
}

function isTimestamp(value) {
  return Number.isSafeInteger(value) && value >= 0 && value <= 8_640_000_000_000_000;
}

function isTimer(timer) {
  if (!timer || !Object.hasOwn(durationsMs, timer.mode)) {
    return false;
  }
  switch (timer.status) {
    case "idle":
      return true;
    case "running":
      return isSessionId(timer.sessionId) && isTimestamp(timer.deadlineMs);
    case "paused":
      return isSessionId(timer.sessionId) && Number.isSafeInteger(timer.remainingMs)
        && timer.remainingMs > 0 && timer.remainingMs <= durationsMs[timer.mode];
    default:
      return false;
  }
}

function isHistory(history) {
  if (!Array.isArray(history)) {
    return false;
  }
  const ids = new Set();
  for (const completion of history) {
    if (!completion || !isSessionId(completion.sessionId) || ids.has(completion.sessionId)
      || !isTimestamp(completion.completedAtMs) || completion.focusedMs !== durationsMs.work) {
      return false;
    }
    ids.add(completion.sessionId);
  }
  return true;
}

export function loadSnapshot(storage) {
  const raw = storage.getItem(snapshotKey);
  if (raw === null) {
    return null;
  }
  const snapshot = JSON.parse(raw);
  if (!snapshot || !isTimer(snapshot.timer) || !isHistory(snapshot.history)) {
    throw new Error("Invalid timer snapshot");
  }
  return snapshot;
}

export function saveSnapshot(storage, snapshot) {
  storage.setItem(snapshotKey, JSON.stringify(snapshot));
}
