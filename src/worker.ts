import "dotenv/config";
import os from "node:os";
import { pool } from "@/db";
import { getAutomationConfig, validateAutomationEnv } from "@/lib/automation/config";
import { runAutomationCycle, sendWorkerHeartbeat } from "@/lib/automation/worker";

const WORKER_ID = `cwn-worker-${os.hostname()}-${process.pid}`;

let shuttingDown = false;
let timer: NodeJS.Timeout | null = null;

async function tick() {
  if (shuttingDown) return;
  try {
    const result = await runAutomationCycle(WORKER_ID);
    console.log("Worker cycle", JSON.stringify(result));
  } catch (err) {
    console.error("Worker cycle failed", err instanceof Error ? err.message : String(err));
  }
}

async function shutdown(signal: string) {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(`[${new Date().toISOString()}] Received ${signal}, shutting down gracefully...`);
  if (timer) clearInterval(timer);
  try {
    await sendWorkerHeartbeat(WORKER_ID, 0, "stopped");
  } catch {
    // ignore
  }
  await pool.end();
  process.exit(0);
}

async function main() {
  const envCheck = validateAutomationEnv();
  for (const w of envCheck.warnings) {
    console.warn(`[env-warning] ${w}`);
  }
  const cfg = getAutomationConfig();
  if (!cfg.NEWS_WORKER_ENABLED) {
    console.log("NEWS_WORKER_ENABLED=false; exiting worker.");
    await pool.end();
    process.exit(0);
  }

  console.log(`[${new Date().toISOString()}] Starting Corporateworldnews Autonomous Worker (${WORKER_ID})`);
  process.on("SIGINT", () => void shutdown("SIGINT"));
  process.on("SIGTERM", () => void shutdown("SIGTERM"));

  await tick();
  timer = setInterval(() => void tick(), 60_000);
}

void main();
