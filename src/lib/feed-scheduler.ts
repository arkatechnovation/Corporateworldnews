import { ensureFreshOpenData } from "./open-data";

const runtime = globalThis as typeof globalThis & { newsroomTimer?: NodeJS.Timeout };

export function startFeedUpdates() {
  if (runtime.newsroomTimer) return;
  const check = () => {
    void ensureFreshOpenData().catch(error => console.error("Newsroom refresh failed", error.message));
  };
  runtime.newsroomTimer = setInterval(check, 60_000);
  runtime.newsroomTimer.unref();
  check();
}
