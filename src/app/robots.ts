import type { MetadataRoute } from "next";
import { siteUrl } from "@/config/site";
import { BACKEND } from "@/config/backend";

/** Private areas stay out of search; everything public (Raises, profiles, opportunities, posts) is crawlable. */
export default function robots(): MetadataRoute.Robots {
  const base = siteUrl();
  return {
    rules: [
      {
        userAgent: "*",
        allow: BACKEND ? "/" : undefined,
        // The demo build shouldn't be indexed at all.
        disallow: BACKEND
          ? [
              "/admin",
              "/workspace",
              "/api/",
              "/dashboard",
              "/settings",
              "/notifications",
              "/saved",
              "/applications",
              "/contributions",
              "/my-raises",
              "/create-raise",
              "/create",
              "/onboarding",
              "/support",
              "/account-restricted",
              "/opportunities/*/apply",
              "/sign-in",
              "/sign-up",
              "/verify-email",
              "/reset-password",
              "/forgot-password",
            ]
          : ["/"],
      },
    ],
    sitemap: BACKEND ? `${base}/sitemap.xml` : undefined,
    host: base,
  };
}
