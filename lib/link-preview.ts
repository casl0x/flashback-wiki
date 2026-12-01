import { lookup } from "node:dns/promises";
import { isIP } from "node:net";
import { unstable_cache } from "next/cache";

// Aperçu d'un lien externe (image, titre, nom du site) lu dans ses balises
// Open Graph, comme le font Discord ou Twitter. Le serveur ouvre une URL
// saisie par un utilisateur : on refuse tout ce qui n'est pas un site public
// (localhost, réseaux privés…) et on borne le temps et la taille de la lecture.

export type LinkPreview = {
  title: string | null;
  image: string | null;
  siteName: string | null;
};

const TIMEOUT_MS = 4000;
const MAX_BYTES = 256 * 1024;
const MAX_REDIRECTS = 3;

function isPrivateIp(ip: string): boolean {
  if (ip.includes(":")) {
    const v = ip.toLowerCase();
    return v === "::1" || v === "::" || v.startsWith("fc") || v.startsWith("fd") || v.startsWith("fe80") || v.startsWith("::ffff:");
  }
  const [a, b] = ip.split(".").map(Number);
  return (
    a === 0 || a === 10 || a === 127 || a >= 224 ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    (a === 100 && b >= 64 && b <= 127)
  );
}

async function assertPublicUrl(url: URL): Promise<void> {
  if (url.protocol !== "http:" && url.protocol !== "https:") throw new Error("protocole");
  if (url.port && url.port !== "80" && url.port !== "443") throw new Error("port");
  const host = url.hostname.replace(/^\[|\]$/g, "").toLowerCase();
  if (host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local") || host.endsWith(".internal")) {
    throw new Error("hôte privé");
  }
  const addresses = isIP(host) ? [{ address: host }] : await lookup(host, { all: true });
  if (addresses.length === 0 || addresses.some((a) => isPrivateIp(a.address))) throw new Error("adresse privée");
}

async function fetchHtml(start: string): Promise<{ html: string; finalUrl: string } | null> {
  let url = new URL(start);
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    await assertPublicUrl(url);
    const res = await fetch(url, {
      redirect: "manual",
      signal: AbortSignal.timeout(TIMEOUT_MS),
      headers: {
        "user-agent": "Mozilla/5.0 (compatible; FlashbackWikiBot/1.0; +https://flashbackwiki.bycaslox.com)",
        accept: "text/html,application/xhtml+xml",
        "accept-language": "fr,en;q=0.8",
      },
    });
    if (res.status >= 300 && res.status < 400) {
      const location = res.headers.get("location");
      if (!location) return null;
      url = new URL(location, url);
      continue;
    }
    if (!res.ok || !res.body) return null;
    if (!(res.headers.get("content-type") ?? "").includes("html")) return null;

    // Seul le début de la page nous intéresse (les balises sont dans <head>).
    const reader = res.body.getReader();
    const chunks: Uint8Array[] = [];
    let size = 0;
    while (size < MAX_BYTES) {
      const { done, value } = await reader.read();
      if (done) break;
      chunks.push(value);
      size += value.length;
    }
    void reader.cancel().catch(() => {});
    return { html: Buffer.concat(chunks).toString("utf8"), finalUrl: url.toString() };
  }
  return null;
}

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };

function decodeEntities(value: string): string {
  return value
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
    .replace(/&([a-z]+);/gi, (m, name) => ENTITIES[name.toLowerCase()] ?? m);
}

function parseMeta(html: string, finalUrl: string): LinkPreview {
  const head = html.slice(0, html.search(/<\/head>/i) > 0 ? html.search(/<\/head>/i) : undefined);
  const meta = new Map<string, string>();
  for (const tag of head.match(/<meta\s[^>]*>/gi) ?? []) {
    const key = /(?:property|name)\s*=\s*["']([^"']+)["']/i.exec(tag)?.[1]?.toLowerCase();
    const content = /content\s*=\s*"([^"]*)"|content\s*=\s*'([^']*)'/i.exec(tag);
    const value = content?.[1] ?? content?.[2];
    if (key && value && !meta.has(key)) meta.set(key, decodeEntities(value).trim());
  }
  const pageTitle = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(head)?.[1];
  const title = meta.get("og:title") || meta.get("twitter:title") || (pageTitle ? decodeEntities(pageTitle).trim() : "") || null;

  let image: string | null = null;
  const rawImage = meta.get("og:image") || meta.get("og:image:url") || meta.get("twitter:image");
  if (rawImage) {
    try {
      const u = new URL(rawImage, finalUrl);
      if (u.protocol === "https:" || u.protocol === "http:") image = u.toString();
    } catch {
      image = null;
    }
  }
  return {
    title: title ? title.replace(/\s+/g, " ").slice(0, 140) : null,
    image,
    siteName: meta.get("og:site_name")?.slice(0, 40) || null,
  };
}

async function loadLinkPreview(url: string): Promise<LinkPreview | null> {
  try {
    const page = await fetchHtml(url);
    return page ? parseMeta(page.html, page.finalUrl) : null;
  } catch {
    return null;
  }
}

/** Aperçu mis en cache 6 h par URL ; `null` si le site est illisible ou refusé. */
export const getLinkPreview = unstable_cache(loadLinkPreview, ["link-preview"], {
  revalidate: 6 * 3600,
  tags: ["link-preview"],
});
