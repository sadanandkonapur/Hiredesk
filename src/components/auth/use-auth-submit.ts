"use client";

import { useEffect, useRef, useState } from "react";
import type { ActionResult } from "@/features/auth/actions";

// Avoid a second request while validation or navigation is settling. Supabase
// remains the authority for rate limits. Only a timestamp is stored in this tab.
export function useAuthSubmit(flow: "confirmation" | "login" | "recovery") {
  const key = `hiredesk:retry:${flow}`;
  const busy = useRef(false);
  const until = useRef(0);
  const [pending, setPending] = useState(false);
  const [remaining, setRemaining] = useState(0);
  const [result, setResult] = useState<ActionResult | null>(null);

  useEffect(() => {
    try {
      const saved = Number(sessionStorage.getItem(key));
      if (Number.isSafeInteger(saved) && saved > Date.now()) until.current = saved;
    } catch {
      // Private browsing may disable storage. The in-memory guard still works.
    }
    if (!until.current) return;
    function tick() {
      const seconds = Math.max(0, Math.ceil((until.current - Date.now()) / 1000));
      setRemaining(seconds);
      if (!seconds) clearInterval(timer);
    }
    const timer = setInterval(tick, 1000);
    const initial = setTimeout(tick, 0);
    return () => {
      clearInterval(timer);
      clearTimeout(initial);
    };
  }, [key, result]);

  async function submit(action: () => Promise<ActionResult>) {
    if (busy.current || until.current > Date.now()) return;
    busy.current = true;
    setPending(true);
    setResult(null);
    let response: ActionResult;
    try {
      response = await action();
    } catch {
      response = { status: "error", message: "Couldn’t reach HireDesk. Please try again." };
    }
    const cooldown = response.status === "error"
      ? response.retryAfterSeconds
      : flow !== "login" && response.redirectTo !== "/onboarding" ? 60 : 0;
    if (cooldown) {
      until.current = Date.now() + cooldown * 1000;
      setRemaining(cooldown);
      try {
        sessionStorage.setItem(key, String(until.current));
      } catch {
        // The current form still observes the cooldown.
      }
    }
    setResult(response);
    busy.current = false;
    setPending(false);
    return response;
  }

  return { submit, pending, remaining, result, disabled: pending || remaining > 0 };
}
