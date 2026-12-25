import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "images.unsplash.com" },
      { protocol: "https", hostname: "i.pravatar.cc" },
      // Supabase Storage public files: post images, portfolio covers, avatars.
      { protocol: "https", hostname: "*.supabase.co", pathname: "/storage/v1/object/public/**" },
    ],
  },
  /** v2 route changes (social direction). Query strings pass through automatically. */
  async redirects() {
    return [
      { source: "/explore", destination: "/raises", permanent: false },
      { source: "/search", destination: "/discover", permanent: false },
      { source: "/creators", destination: "/discover?tab=people", permanent: false },
      { source: "/creators/:username", destination: "/u/:username", permanent: false },
      { source: "/grants", destination: "/opportunities?type=grant", permanent: false },
      { source: "/sponsorships", destination: "/opportunities?type=sponsorship", permanent: false },
      { source: "/following", destination: "/saved?tab=following", permanent: false },
      { source: "/admin/payouts", destination: "/admin/fulfilment", permanent: false },
    ];
  },
  turbopack: {
    rules: {
      "*.css": { loaders: ["@tailwindcss/turbopack"], as: "*.css" },
    },
  },
};

export default nextConfig;
