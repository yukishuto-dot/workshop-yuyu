export const durationsMs = Object.freeze({ work: 25 * 60_000, rest: 5 * 60_000 });

export function createTimer(mode = "work") {
  return { mode, status: "idle" };
}

export function remainingTimeMs(timer, nowMs) {
  switch (timer.status) {
    case "idle":
      return durationsMs[timer.mode];
    case "running":
      return Math.max(0, Math.min(durationsMs[timer.mode], timer.deadlineMs - nowMs));
    case "paused":
      return timer.remainingMs;
  }
  throw new Error(`Unknown timer status: ${timer.status}`);
}

export function transition(timer, action, nowMs, sessionId) {
  const { mode, status } = timer;
  switch (action) {
    case "start":
      if (status === "idle") {
        if (!sessionId) {
          throw new Error("A new timer needs a session ID");
        }
        return { mode, status: "running", sessionId, deadlineMs: nowMs + durationsMs[mode] };
      }
      break;
    case "pause":
      if (status === "running") {
        const remainingMs = remainingTimeMs(timer, nowMs);
        if (remainingMs > 0) {
          return { mode, status: "paused", sessionId: timer.sessionId, remainingMs };
        }
      }
      break;
    case "resume":
      if (status === "paused") {
        return {
          mode, status: "running", sessionId: timer.sessionId,
          deadlineMs: nowMs + timer.remainingMs,
        };
      }
      break;
    case "reset":
      return status === "idle" ? timer : createTimer(mode);
    default:
      throw new Error(`Unknown timer action: ${action}`);
  }
  return timer;
}

export function advanceTimer(timer, nowMs) {
  if (timer.status !== "running" || nowMs < timer.deadlineMs) {
    return null;
  }
  const isWork = timer.mode === "work";
  return {
    timer: createTimer(isWork ? "rest" : "work"),
    completion: isWork ? {
      sessionId: timer.sessionId,
      completedAtMs: timer.deadlineMs,
      focusedMs: durationsMs.work,
    } : null,
  };
}
