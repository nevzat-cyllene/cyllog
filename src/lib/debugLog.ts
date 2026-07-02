type DebugPayload = {
  location: string;
  message: string;
  data?: Record<string, unknown>;
  hypothesisId?: string;
  runId?: string;
};

export function debugLog(payload: DebugPayload) {
  const entry = { sessionId: "f3c509", timestamp: Date.now(), ...payload };
  // #region agent log
  try {
    const key = "cyllog-debug-f3c509";
    const prev = JSON.parse(sessionStorage.getItem(key) || "[]") as unknown[];
    prev.push(entry);
    sessionStorage.setItem(key, JSON.stringify(prev.slice(-80)));
  } catch {
    /* ignore */
  }
  fetch("http://127.0.0.1:7260/ingest/8a6cd521-10aa-406e-940d-c617fc11d7d4", {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Debug-Session-Id": "f3c509" },
    body: JSON.stringify(entry),
  }).catch(() => {});
  // #endregion
}
