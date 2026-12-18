import { useEffect, useState } from "react";

import { API_BASE_URL } from "@/lib/api";

const POLL_INTERVAL_MS = 15_000;

export function useApiHealth() {
  const [apiOnline, setApiOnline] = useState<boolean | null>(null);

  useEffect(() => {
    let controller = new AbortController();
    let intervalId: ReturnType<typeof setInterval> | undefined;

    function checkHealth() {
      controller = new AbortController();
      fetch(`${API_BASE_URL}/actuator/health`, { signal: controller.signal })
        .then((response) => setApiOnline(response.ok))
        .catch((cause: unknown) => {
          if (cause instanceof DOMException && cause.name === "AbortError")
            return;
          setApiOnline(false);
        });
    }

    function startPolling() {
      checkHealth();
      intervalId = setInterval(checkHealth, POLL_INTERVAL_MS);
    }

    function handleVisibilityChange() {
      if (document.visibilityState === "visible") {
        startPolling();
      } else {
        clearInterval(intervalId);
        controller.abort();
      }
    }

    startPolling();
    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      clearInterval(intervalId);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      controller.abort();
    };
  }, []);

  return apiOnline;
}
