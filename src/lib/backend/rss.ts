/**
 * Minimal RSS 2.0 / Atom parser for the feed worker. It only reads the handful of fields we need
 * (id, title, link, summary, date) and has no dependencies. It is not a general XML parser.
 */
export type FeedItem = { guid: string; title: string; link: string; summary: string; published?: string };

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };

export function decodeEntities(s: string) {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e: string) => {
    if (e[0] === "#") {
      const code = e[1]?.toLowerCase() === "x" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      return Number.isFinite(code) && code > 0 && code < 0x110000 ? String.fromCodePoint(code) : m;
    }
    return ENTITIES[e.toLowerCase()] ?? m;
  });
}

/** Text content: CDATA unwrapped, tags stripped, entities decoded, whitespace collapsed. */
export function plainText(s: string) {
  const unwrapped = s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1");
  // Entities first (escaped HTML inside RSS descriptions), then strip the resulting tags.
  const html = decodeEntities(unwrapped);
  return decodeEntities(
    html
      .replace(/<(script|style)[\s\S]*?<\/\1>/gi, " ")
      .replace(/<br\s*\/?>|<\/p>|<\/li>/gi, "\n")
      .replace(/<[^>]+>/g, " "),
  )
    .replace(/[ \t\f\v\r]+/g, " ")
    .replace(/\s*\n\s*/g, "\n")
    .trim();
}

function tag(block: string, name: string): string | undefined {
  const m = block.match(new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`, "i"));
  return m?.[1];
}

function attr(el: string, name: string) {
  return el
    .match(new RegExp(`\\s${name}\\s*=\\s*("([^"]*)"|'([^']*)')`, "i"))
    ?.slice(2)
    .find((x) => x !== undefined);
}

function toIso(d?: string) {
  if (!d) return undefined;
  const t = Date.parse(plainText(d));
  return Number.isFinite(t) ? new Date(t).toISOString() : undefined;
}

export function parseFeed(xml: string): FeedItem[] {
  const items: FeedItem[] = [];
  const isAtom = /<feed[\s>]/i.test(xml) && !/<rss[\s>]/i.test(xml);
  const blocks = xml.match(isAtom ? /<entry[\s>][\s\S]*?<\/entry>/gi : /<item[\s>][\s\S]*?<\/item>/gi) ?? [];
  for (const b of blocks) {
    let link = "";
    if (isAtom) {
      const links = b.match(/<link\b[^>]*>/gi) ?? [];
      const alt = links.find((l) => !/rel\s*=/.test(l) || /rel\s*=\s*["']alternate["']/i.test(l)) ?? links[0];
      link = (alt && attr(alt, "href")) ?? "";
    } else {
      link = plainText(tag(b, "link") ?? "");
      if (!link) {
        const guid = b.match(/<guid\b[^>]*>([\s\S]*?)<\/guid>/i);
        if (guid && !/isPermaLink\s*=\s*["']false/i.test(guid[0])) link = plainText(guid[1] ?? "");
      }
    }
    link = decodeEntities(link.trim());
    const title = plainText(tag(b, "title") ?? "");
    const summary = plainText(
      (isAtom ? (tag(b, "summary") ?? tag(b, "content")) : (tag(b, "description") ?? tag(b, "content:encoded"))) ?? "",
    );
    const guid = plainText((isAtom ? tag(b, "id") : tag(b, "guid")) ?? "") || link;
    const published = toIso(
      isAtom ? (tag(b, "published") ?? tag(b, "updated")) : (tag(b, "pubDate") ?? tag(b, "dc:date")),
    );
    if (!title || !/^https?:\/\//i.test(link) || !guid) continue;
    items.push({ guid: guid.slice(0, 500), title, link, summary, published });
  }
  return items;
}
