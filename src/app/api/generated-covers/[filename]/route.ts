import { readFile } from "node:fs/promises";
import path from "node:path";

export async function GET(_request: Request, { params }: { params: Promise<{ filename: string }> }) {
  const { filename } = await params;
  if (!/^cwn-[a-z0-9-]+-[a-f0-9]{16}\.svg$/.test(filename)) return new Response(null, { status: 404 });
  try {
    const svg = await readFile(path.join(process.cwd(), "public", "generated-covers", filename), "utf8");
    return new Response(svg, { headers: {
      "Content-Type": "image/svg+xml", "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; sandbox",
      "Cache-Control": "public, max-age=31536000, immutable",
    } });
  } catch {
    return new Response(null, { status: 404 });
  }
}
