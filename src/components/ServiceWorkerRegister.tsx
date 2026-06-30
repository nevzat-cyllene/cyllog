import { useEffect } from "react";

export function ServiceWorkerRegister() {
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js").catch(() => {
      // Production HTTPS only; ignore dev/unsupported environments.
    });
  }, []);

  return null;
}
