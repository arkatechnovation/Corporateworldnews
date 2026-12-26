import { useCallback, useEffect, useState } from "react";

export function useAdminList<T>(url: string, key: string) {
  const [items, setItems] = useState<T[]>([]);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");

  const load = useCallback(async (signal?: AbortSignal) => {
    try {
      const response = await fetch(url, { cache: "no-store", signal });
      if (!response.ok) throw new Error("Request failed");
      const rows = (await response.json())[key];
      if (!Array.isArray(rows)) throw new Error("Invalid list");
      if (signal?.aborted) return;
      setItems(rows);
      setStatus("ready");
    } catch {
      if (!signal?.aborted) setStatus("error");
    }
  }, [url, key]);

  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(() => void load(controller.signal), 0);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [load]);

  return { items, status, load };
}
