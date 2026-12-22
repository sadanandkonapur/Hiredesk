import type { NextConfig } from "next";
import { getPublicSupabaseEnv, getSiteUrl, isSecretSupabaseKey } from "./src/lib/env/public";

// Catch bad email redirects and missing credentials before a production promotion.
// Local builds and preview environments can still use their own test settings.
if (process.env.VERCEL_ENV === "production") {
  // Report configuration problems without stopping the build. A failed build leaves
  // the previous deployment in place, and these settings can be corrected in Vercel
  // and applied by redeploying.
  const warn = (message: string) => console.warn(`[production configuration] ${message}`);
  try {
    getSiteUrl();
  } catch (error) {
    warn(error instanceof Error ? error.message : "NEXT_PUBLIC_SITE_URL could not be read.");
  }
  try {
    const { url } = getPublicSupabaseEnv();
    if (new URL(url).protocol !== "https:") warn("Supabase must use HTTPS.");
  } catch (error) {
    warn(error instanceof Error ? error.message : "Supabase configuration is invalid.");
  }
  if (!isSecretSupabaseKey(process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ?? "")) {
    warn("Set a server-only SUPABASE_SERVICE_ROLE_KEY for production.");
  }
}

/**
 * Restrict embedding, document base URLs and plugins without interfering with
 * Next's inline hydration scripts or outbound employer links.
 */
const securityHeaders = [
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Content-Security-Policy", value: "base-uri 'self'; object-src 'none'; frame-ancestors 'none'" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=()",
  },
];

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // Pin the workspace root to this project. Without it, Next can pick up an
  // unrelated lockfile in a parent folder such as the user's home directory.
  turbopack: {
    root: import.meta.dirname,
  },
  experimental: {
    optimizePackageImports: ["lucide-react"],
  },
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default nextConfig;
