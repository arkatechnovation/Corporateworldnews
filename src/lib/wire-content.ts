import "server-only";

/**
 * Full-content scraping of third-party commercial publishers (Mint, The Hindu, etc.)
 * is disabled to enforce copyright compliance. Only permitted RSS summaries are returned.
 */
export async function wireParagraphs(_link: string, summary: string): Promise<string[]> {
  const clean = summary?.trim();
  return clean ? [clean] : [];
}
