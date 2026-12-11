export function localDayKey(timeMs) {
  const date = new Date(timeMs);
  return `${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()}`;
}

export function recordCompletion(history, completion) {
  if (!completion || history.some(({ sessionId }) => sessionId === completion.sessionId)) {
    return history;
  }
  return [...history, completion];
}

export function summarizeDay(history, dayKey, toDayKey = localDayKey) {
  let count = 0;
  let focusedMs = 0;
  for (const completion of history) {
    if (toDayKey(completion.completedAtMs) === dayKey) {
      count++;
      focusedMs += completion.focusedMs;
    }
  }
  return { count, focusedMs };
}
