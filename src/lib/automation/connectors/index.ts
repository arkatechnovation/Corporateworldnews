import type { SourceConnector } from "./base";
import { pibConnector } from "./pib";
import { gdeltConnector } from "./gdelt";
import { datagovConnector, worldBankConnector } from "./datagov";
import { createPolicyGatedRssConnector } from "./restricted";

const connectors = new Map<string, SourceConnector>([
  ["pib_rss", pibConnector],
  ["gdelt_api", gdeltConnector],
  ["worldbank_api", worldBankConnector],
  ["datagov_api", datagovConnector],
  ["rbi_rss", createPolicyGatedRssConnector("rbi_rss")],
  ["sebi_feed", createPolicyGatedRssConnector("sebi_feed")],
  ["ministry_feed", createPolicyGatedRssConnector("ministry_feed")],
  ["corporate_ir", createPolicyGatedRssConnector("corporate_ir")],
  ["rss_discovery", createPolicyGatedRssConnector("rss_discovery")],
  ["rss", createPolicyGatedRssConnector("rss")],
]);

export function getConnectorForSourceType(sourceType: string): SourceConnector {
  return connectors.get(sourceType) ?? createPolicyGatedRssConnector(sourceType);
}
