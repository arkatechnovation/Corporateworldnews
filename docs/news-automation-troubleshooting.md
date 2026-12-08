# Autonomous News Engine — Troubleshooting

- **Worker not publishing**: Check `/admin/automation` for `emergency_pause`, `global_automation_enabled`, `global_auto_publish_enabled`, or hourly quota (`max_publish_per_hour`). Check `/api/health` for worker heartbeat and queue backlog.
- **Source circuit breaker open**: Sources with 3+ consecutive failures enter exponential cooldown (`circuitOpenUntil`). Inspect `lastError` in `/admin/automation` and click **Test** or **Sync Now** once resolved.
- **Articles quarantined**: Inspect `/admin/automation` → **Exceptions & Quarantine** for exact `errorMessage` (e.g., low word count, missing attribution, PII pattern, or policy change).
- **Stuck jobs after server restart**: `recoverStaleLeases()` automatically resets jobs whose `leaseExpiresAt` has passed back to `RETRY_PENDING` on the next cycle.
- **Policy changed**: If `monitorSourcePolicy()` detects a hash change on `copyrightPolicyUrl`, it sets `permissionStatus = 'UNKNOWN'` and pauses `autoPublishEnabled` until reviewed.
