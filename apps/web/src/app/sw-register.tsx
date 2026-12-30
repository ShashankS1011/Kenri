"use client";

import { useEffect, useRef, useState } from "react";
import { useI18n } from "./locale-provider";

export function ServiceWorkerRegistrar() {
  const { t } = useI18n();
  const [waitingWorker, setWaitingWorker] = useState<ServiceWorker | null>(null);
  const updateAcceptedRef = useRef(false);
  const refreshingRef = useRef(false);

  useEffect(() => {
    if (
      process.env.NODE_ENV !== "production" ||
      typeof window === "undefined" ||
      !("serviceWorker" in navigator)
    ) {
      return;
    }

    let cancelled = false;
    let registration: ServiceWorkerRegistration | undefined;
    let trackedWorker: ServiceWorker | null = null;

    const notifyWaiting = (worker: ServiceWorker | null) => {
      if (cancelled || !worker || !navigator.serviceWorker.controller) return;
      setWaitingWorker((current) => (current === worker ? current : worker));
    };

    const handleStateChange = () => {
      if (trackedWorker?.state === "installed" && navigator.serviceWorker.controller) {
        notifyWaiting(trackedWorker);
      }
    };

    const handleUpdateFound = () => {
      const installing = registration?.installing;
      if (!installing) return;
      if (trackedWorker) {
        trackedWorker.removeEventListener("statechange", handleStateChange);
      }
      trackedWorker = installing;
      trackedWorker.addEventListener("statechange", handleStateChange);
    };

    const handleControllerChange = () => {
      if (!updateAcceptedRef.current || refreshingRef.current) return;
      refreshingRef.current = true;
      window.location.reload();
    };

    navigator.serviceWorker.addEventListener("controllerchange", handleControllerChange);

    void navigator.serviceWorker
      .register("/sw.js", { scope: "/" })
      .then((reg) => {
        if (cancelled) return;
        registration = reg;
        if (reg.waiting && navigator.serviceWorker.controller) {
          notifyWaiting(reg.waiting);
        }
        reg.addEventListener("updatefound", handleUpdateFound);
      })
      .catch(() => {
        // Ignore registration errors in restricted browser contexts.
      });

    return () => {
      cancelled = true;
      navigator.serviceWorker.removeEventListener("controllerchange", handleControllerChange);
      registration?.removeEventListener("updatefound", handleUpdateFound);
      trackedWorker?.removeEventListener("statechange", handleStateChange);
    };
  }, []);

  if (!waitingWorker) return null;

  const handleUpdateNow = () => {
    updateAcceptedRef.current = true;
    waitingWorker.postMessage({ type: "SKIP_WAITING" });
  };

  return (
    <div
      role="status"
      aria-live="polite"
      className="sw-update-toast"
        >
      <span>
        {t("sw.update_available")}
      </span>
      <button
        type="button"
        onClick={handleUpdateNow}
      >
        {t("sw.update_now")}
      </button>
    </div>
  );
}
