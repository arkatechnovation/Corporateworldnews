import { Agent, fetch } from "undici";
import dns from "node:dns/promises";
import net from "node:net";

const BLOCKED_HOSTNAMES = new Set([
  "localhost",
  "localhost.localdomain",
  "metadata.google.internal",
  "169.254.169.254",
]);

export function isPrivateOrReservedIp(ip: string): boolean {
  const clean = ip.replace(/^\[|\]$/g, "").split("%")[0];
  if (net.isIPv4(clean)) {
    const parts = clean.split(".").map(Number);
    if (parts.length !== 4 || parts.some((n) => Number.isNaN(n))) return true;
    const [a, b] = parts;
    if (a === 0) return true; // 0.0.0.0/8
    if (a === 10) return true; // 10.0.0.0/8
    if (a === 127) return true; // 127.0.0.0/8 loopback
    if (a === 169 && b === 254) return true; // 169.254.0.0/16 link-local & cloud metadata
    if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12
    if ((a === 192 && [0, 2, 88].includes(b)) || (a === 198 && [18,19,51].includes(b)) || (a === 203 && b === 0)) return true;
    if (a === 192 && b === 168) return true; // 192.168.0.0/16
    if (a === 100 && b >= 64 && b <= 127) return true; // 100.64.0.0/10 CGNAT
    if (a >= 224) return true; // multicast / reserved
    return false;
  }
  if (net.isIPv6(clean)) {
    return !/^[23][0-9a-f]{3}:/i.test(clean) || /^(2001:(0*:|db8:)|2002:)/i.test(clean);

  }
  return true;
}

export async function validateExternalUrl(
  rawUrl: string,
  options?: { allowHttp?: boolean; skipDnsCheck?: boolean }
): Promise<{ ok: true; url: URL } | { ok: false; reason: string }> {
  let url: URL;
  try {
    url = new URL(rawUrl.trim());
  } catch {
    return { ok: false, reason: "Invalid URL format." };
  }

  const allowedProtocols = options?.allowHttp ? ["https:", "http:"] : ["https:"];
  if (!allowedProtocols.includes(url.protocol)) {
    return { ok: false, reason: `Disallowed protocol: ${url.protocol}` };
  }

  if (url.username || url.password) {
    return { ok: false, reason: "URLs with embedded credentials are not allowed." };
  }

  const host = url.hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (
    !host ||
    BLOCKED_HOSTNAMES.has(host) ||
    host.endsWith(".local") ||
    host.endsWith(".internal") ||
    host.endsWith(".localhost")
  ) {
    return { ok: false, reason: `Blocked internal hostname: ${host}` };
  }

  if (net.isIP(host) && isPrivateOrReservedIp(host)) {
    return { ok: false, reason: `Blocked private or reserved IP: ${host}` };
  }

  if (!options?.skipDnsCheck && !net.isIP(host)) {
    try {
      const resolved = await dns.lookup(host, { all: true });
      if (!resolved.length) {
        return { ok: false, reason: `DNS lookup returned no addresses for ${host}` };
      }
      for (const entry of resolved) {
        if (isPrivateOrReservedIp(entry.address)) {
          return { ok: false, reason: `DNS resolved to private/reserved IP: ${entry.address}` };
        }
      }
    } catch {
      return { ok: false, reason: `DNS resolution failed for ${host}` };
    }
  }

  return { ok: true, url };
}

// Validate the DNS answers used to establish the socket, including each redirect.
const dispatcher = new Agent({ connect: { lookup(host, options, callback) {
  dns.lookup(host, { all: true, family: options.family === 6 ? 6 : options.family === 4 ? 4 : 0 }).then(records => {
    if (!records.length || records.some(record => isPrivateOrReservedIp(record.address))) {
      callback(new Error("Blocked DNS destination."), "", 4);
    } else if (options.all) callback(null, records);
    else callback(null, records[0].address, records[0].family);
  }).catch(error => callback(error, "", 4));
} } });

export async function safeFetch(
  rawUrl: string,
  options?: {
    allowHttp?: boolean;
    timeoutMs?: number;
    maxBytes?: number;
    headers?: Record<string, string>;
    allowedDomains?: string[];
    useDefaultUserAgent?: boolean;
  }
): Promise<{ ok: true; status: number; headers: Headers; body: string; finalUrl: string } | { ok: false; status?: number; reason: string }> {
  const timeoutMs = options?.timeoutMs ?? 20_000;
  const maxBytes = options?.maxBytes ?? 5 * 1024 * 1024;
  let currentUrl = rawUrl;
  const signal = AbortSignal.timeout(Math.min(timeoutMs, 60_000));

  for (let hop = 0; hop < 4; hop += 1) {
    const check = await validateExternalUrl(currentUrl, { allowHttp: options?.allowHttp, skipDnsCheck: true });
    if (!check.ok) return { ok: false, reason: check.reason };

    if (options?.allowedDomains?.length) {
      const host = check.url.hostname.toLowerCase();
      const allowed = options.allowedDomains.some(
        (d) => host === d.toLowerCase() || host.endsWith(`.${d.toLowerCase()}`)
      );
      if (!allowed) {
        return { ok: false, reason: `Domain ${host} is outside allowed source domains.` };
      }
    }

    const reqHeaders: Record<string, string> = {
      ...(options?.useDefaultUserAgent
        ? {}
        : { "User-Agent": "CorporateWorldNewsBot/2.0 (+https://corporateworldnews.com)" }),
      ...options?.headers,
    };
    const request = () => fetch(check.url.toString(), {
      method: "GET",
      redirect: "manual",
      dispatcher,
      signal,
      headers: reqHeaders,
    });

    // Retry one transient transport failure within the original total time budget.
    const res = await request().catch(error => {
      if (signal.aborted || error?.cause?.message === "Blocked DNS destination.") throw error;
      return request();
    });

    if (res.status >= 300 && res.status < 400) {
      await res.body?.cancel();
      const loc = res.headers.get("location");
      if (!loc) return { ok: false, status: res.status, reason: "Redirect without Location header." };
      currentUrl = new URL(loc, check.url).toString();
      continue;
    }

    if (!res.ok) {
      await res.body?.cancel();
      return { ok: false, status: res.status, reason: `HTTP ${res.status} ${res.statusText}` };
    }

    const contentLength = Number(res.headers.get("content-length") || "0");
    if (contentLength > maxBytes) {
      await res.body?.cancel();
      return { ok: false, status: res.status, reason: `Response exceeds maxBytes (${contentLength} > ${maxBytes})` };
    }

    const reader = res.body?.getReader();
    if (!reader) {
      const text = await res.text();
      if (Buffer.byteLength(text, "utf8") > maxBytes) {
        return { ok: false, status: res.status, reason: "Response body exceeded maxBytes." };
      }
      return { ok: true, status: res.status, headers: new Headers([...res.headers]), body: text, finalUrl: check.url.toString() };
    }

    const chunks: Uint8Array[] = [];
    let total = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value) {
        total += value.byteLength;
        if (total > maxBytes) {
          await reader.cancel();
          return { ok: false, status: res.status, reason: `Streamed response exceeded maxBytes (${maxBytes})` };
        }
        chunks.push(value);
      }
    }

    const body = Buffer.concat(chunks).toString("utf8");
    return { ok: true, status: res.status, headers: new Headers([...res.headers]), body, finalUrl: check.url.toString() };
  }

  return { ok: false, reason: "Too many redirects." };
}

export function sanitizeUntrustedHtml(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, "")
    .replace(/<style[\s\S]*?<\/style>/gi, "")
    .replace(/<iframe[\s\S]*?<\/iframe>/gi, "")
    .replace(/<object[\s\S]*?<\/object>/gi, "")
    .replace(/<embed[^>]*>/gi, "")
    .replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, "")
    .replace(/javascript:/gi, "");
}

export function redactSecrets(input: string): string {
  return input
    .replace(/(postgres(?:ql)?:\/\/[^:\s]+:)[^@\s]+(@)/gi, "$1***$2")
    .replace(/(Bearer\s+)[A-Za-z0-9._-]+/gi, "$1***")
    .replace(/(api[_-]?key|secret|token|password)=([^&\s]+)/gi, "$1=***");
}
