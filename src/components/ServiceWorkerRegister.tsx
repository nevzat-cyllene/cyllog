import { useEffect } from "react";

export function ServiceWorkerRegister() {
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;

    void navigator.serviceWorker
      .register("/sw.js")
      .then((reg) => {
        // Pull the latest shell (boot splash / manifest) without forcing a page reload.
        void reg.update();
      })
      .catch(() => {
        // Production HTTPS only; ignore dev/unsupported environments.
      });
  }, []);

  return null;
}
