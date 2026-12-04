import "dotenv/config";
import { pool } from "./index";
import {
  syncLiveMarketInstruments,
  syncMacroEconomyIndicators,
  syncOpenNewsWires,
} from "../lib/open-data";

async function main() {
  console.log("Syncing open-source live data feeds into PostgreSQL...");
  const [mkt, macro, wire] = await Promise.all([
    syncLiveMarketInstruments(),
    syncMacroEconomyIndicators(),
    syncOpenNewsWires(),
  ]);
  console.log("Markets:", mkt);
  console.log("Macro:", macro);
  console.log("News Wire:", wire);
  await pool.end();
}

main().catch((err) => {
  console.error("Open data sync failed:", err);
  process.exit(1);
});
