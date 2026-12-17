import { useCallback, useEffect, useRef, useState } from "react";
import { cloud, fetchSnapshot, type Snapshot } from "@/lib/cloud";
const empty: Snapshot = { account: null, records: [], dates: [] };
export function useCloudBookings(enabled = true) {
  const [snapshot, setSnapshot] = useState(empty);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(!!cloud);
  const version = useRef(0),
    identity = useRef("");
  const refresh = useCallback(async () => {
    if (!enabled || !cloud) return;
    const job = ++version.current;
    try {
      const { data, error } = await cloud.auth.getSession();
      if (error) throw error;
      const id = data.session?.user.id ?? "";
      if (job !== version.current) return;
      if (id !== identity.current) {
        identity.current = id;
        setSnapshot(empty);
        setLoading(true);
      }
      const next = await fetchSnapshot(data.session);
      if (job === version.current) {
        setSnapshot(next);
        setError("");
      }
    } catch {
      if (job === version.current) {
        setSnapshot(empty);
        setError("Не удалось загрузить данные. Проверьте соединение.");
      }
    } finally {
      if (job === version.current) setLoading(false);
    }
  }, [enabled]);
  useEffect(() => {
    if (!enabled || !cloud) return;
    let timer: ReturnType<typeof setTimeout>;
    const listener = cloud.auth.onAuthStateChange((event) => {
      if (event === "SIGNED_OUT") {
        ++version.current;
        setSnapshot(empty);
        identity.current = "";
      }
      clearTimeout(timer);
      timer = setTimeout(() => void refresh(), 0);
    });
    let stopped = false;
    let pollingTimer: ReturnType<typeof setTimeout>;
    async function poll() {
      if (document.visibilityState === "visible" && identity.current)
        await refresh();
      if (!stopped) pollingTimer = setTimeout(poll, 15000);
    }
    pollingTimer = setTimeout(poll, 15000);
    window.addEventListener("focus", refresh);
    window.addEventListener("hashchange", refresh);
    return () => {
      ++version.current;
      stopped = true;
      clearTimeout(pollingTimer);
      clearTimeout(timer);
      listener.data.subscription.unsubscribe();
      window.removeEventListener("focus", refresh);
      window.removeEventListener("hashchange", refresh);
    };
  }, [enabled, refresh]);
  return { ...snapshot, error, loading, refresh };
}
