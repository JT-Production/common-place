import { ogImage, OG_SIZE, OG_TYPE } from "@/lib/og";
import { siteConfig } from "@/config/site";

export const alt = "Commonplace — Fund what you're building";
export const size = OG_SIZE;
export const contentType = OG_TYPE;

export default function Image() {
  return ogImage({
    eyebrow: "Commonplace",
    title: siteConfig.tagline,
    subtitle: "Raise funds for what you need, share your work, and find grants and opportunities.",
  });
}
