import { useCallback, useEffect, useRef, useState } from "react";
import { call, cloud, rememberAccount, type Snapshot } from "@/lib/cloud";
const empty: Snapshot = { account: null, records: [], dates: [] };
export function useCloudBookings(enabled = true) {
  const [snapshot, setSnapshot] = useState(empty);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(cloud);
  const version = useRef(0);
  const refresh = useCallback(async () => {
    if (!enabled || !cloud) return;
    const job = ++version.current;
    try {
      const next = await call<Snapshot>("snapshot");
      if (job === version.current) {
        rememberAccount(next.account);
        setSnapshot(next);
        setError("");
      }
    } catch {
      if (job === version.current) {
        rememberAccount(null);
        setSnapshot(empty);
        setError("Не удалось загрузить данные. Проверьте соединение.");
      }
    } finally {
      if (job === version.current) setLoading(false);
    }
  }, [enabled]);
  useEffect(() => {
    if (!enabled || !cloud) return;
    // Retire the previous SDK's per-project browser session on upgrade.
    try {
      const ref = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL!).hostname.split(".")[0];
      localStorage.removeItem("sb-" + ref + "-auth-token");
    } catch { /* Storage may be unavailable. */ }
    const reset = () => {
      rememberAccount(null);
      setSnapshot(empty);
      setLoading(true);
      void refresh();
    };
    const channel = "BroadcastChannel" in window ? new BroadcastChannel("hemme-session") : null;
    if (channel) channel.onmessage = reset;
    window.addEventListener("hemme-session", reset);
    window.addEventListener("focus", refresh);
    window.addEventListener("pageshow", refresh);
    window.addEventListener("hashchange", refresh);
    void refresh();
    return () => {
      ++version.current;
      channel?.close();
      window.removeEventListener("hemme-session", reset);
      window.removeEventListener("focus", refresh);
      window.removeEventListener("pageshow", refresh);
      window.removeEventListener("hashchange", refresh);
    };
  }, [enabled, refresh]);
  useEffect(() => {
    if (!snapshot.expires) return;
    const timer = setTimeout(() => window.dispatchEvent(new Event("hemme-session")),
      Math.max(1000, snapshot.expires - Date.now()));
    return () => clearTimeout(timer);
  }, [snapshot.expires]);
  return { ...snapshot, error, loading, refresh };
}
