import { ImageResponse } from "next/og";

/**
 * Shared Open Graph card (1200×630) for link previews on WhatsApp, X, LinkedIn, iMessage…
 * Satori only renders PNG/JPEG/GIF, so remote images are fetched first and dropped if they're another format
 * (WebP/AVIF), too big or slow — the card still renders, just without the picture.
 */
export const OG_SIZE = { width: 1200, height: 630 };
export const OG_TYPE = "image/png";

const LIME = "#d4fa38";
const BG = "#f7f7f5";
const FG = "#171717";
const MUTED = "#6b6b6b";

export async function embedImage(url?: string | null): Promise<string | null> {
  if (!url || !/^https:\/\//.test(url)) return null;
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(3500), headers: { Accept: "image/png,image/jpeg" } });
    if (!res.ok) return null;
    const type = (res.headers.get("content-type") ?? "").split(";")[0]!.trim();
    if (!["image/png", "image/jpeg", "image/jpg", "image/gif"].includes(type)) return null;
    const buf = await res.arrayBuffer();
    if (buf.byteLength > 4 * 1024 * 1024) return null;
    return `data:${type};base64,${Buffer.from(buf).toString("base64")}`;
  } catch {
    return null;
  }
}

const clip = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s);

export type OgCard = {
  /** Small label above the title, e.g. "Raise" or "Grant · Lagos". */
  eyebrow: string;
  title: string;
  subtitle?: string;
  /** Large picture on the right (cover, Raise image). */
  image?: string | null;
  /** Round picture (avatar/logo) shown next to `byline`. */
  avatar?: string | null;
  byline?: string;
  /** 0–1 progress bar (Raises). */
  progress?: number;
  progressLabel?: string;
};

export function ogImage(card: OgCard) {
  const hasImage = !!card.image;
  const titleSize = card.title.length > 70 ? 50 : card.title.length > 40 ? 60 : 70;
  return new ImageResponse(
    <div style={{ display: "flex", width: "100%", height: "100%", background: BG, color: FG, padding: 56 }}>
      <div style={{ display: "flex", flexDirection: "column", flex: 1, minWidth: 0, paddingRight: hasImage ? 48 : 0 }}>
        <div style={{ display: "flex", alignItems: "center" }}>
          <div
            style={{
              display: "flex",
              background: LIME,
              color: FG,
              borderRadius: 999,
              padding: "8px 20px",
              fontSize: 26,
              fontWeight: 600,
            }}
          >
            {clip(card.eyebrow, 40)}
          </div>
        </div>
        <div
          style={{
            display: "flex",
            marginTop: 28,
            fontSize: titleSize,
            fontWeight: 700,
            lineHeight: 1.08,
            letterSpacing: -1.5,
          }}
        >
          {clip(card.title, 110)}
        </div>
        {card.subtitle && (
          <div style={{ display: "flex", marginTop: 20, fontSize: 30, lineHeight: 1.3, color: MUTED }}>
            {clip(card.subtitle, hasImage ? 120 : 180)}
          </div>
        )}
        <div style={{ display: "flex", flex: 1 }} />
        {card.progress !== undefined && (
          <div style={{ display: "flex", flexDirection: "column", marginBottom: 28 }}>
            <div style={{ display: "flex", height: 16, borderRadius: 999, background: "#e7e7e3", overflow: "hidden" }}>
              <div
                style={{
                  display: "flex",
                  width: `${Math.max(2, Math.min(100, card.progress * 100))}%`,
                  background: FG,
                  borderRadius: 999,
                }}
              />
            </div>
            {card.progressLabel && (
              <div style={{ display: "flex", marginTop: 12, fontSize: 28, fontWeight: 600 }}>{card.progressLabel}</div>
            )}
          </div>
        )}
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div style={{ display: "flex", alignItems: "center", minWidth: 0 }}>
            {card.avatar && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={card.avatar}
                alt=""
                width={56}
                height={56}
                style={{ borderRadius: 999, objectFit: "cover", marginRight: 16 }}
              />
            )}
            {card.byline && (
              <div style={{ display: "flex", fontSize: 28, fontWeight: 600 }}>{clip(card.byline, 40)}</div>
            )}
          </div>
          <div style={{ display: "flex", alignItems: "center", fontSize: 30, fontWeight: 700, letterSpacing: -0.5 }}>
            <div
              style={{ display: "flex", width: 22, height: 22, borderRadius: 999, background: LIME, marginRight: 10 }}
            />
            commonplace
          </div>
        </div>
      </div>
      {hasImage && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={card.image!}
          alt=""
          width={420}
          height={518}
          style={{ borderRadius: 32, objectFit: "cover", width: 420, height: 518 }}
        />
      )}
    </div>,
    { ...OG_SIZE, headers: { "Cache-Control": "public, max-age=300, s-maxage=3600, stale-while-revalidate=86400" } },
  );
}
