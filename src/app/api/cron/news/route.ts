import { NextResponse } from "next/server";
import { getAutomationConfig } from "@/lib/automation/config";
import { runAutomationCycle } from "@/lib/automation/worker";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const cfg = getAutomationConfig();
  const authHeader = request.headers.get("authorization") || "";
  const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";

  if (!cfg.CRON_SECRET || token !== cfg.CRON_SECRET) {
    return NextResponse.json({ error: "Unauthorized cron trigger." }, { status: 401 });
  }

  try {
    const result = await runAutomationCycle("cron-http-worker");
    return NextResponse.json({ ok: true, result });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Cron execution failed." },
      { status: 500 }
    );
  }
}
