import { z } from "zod";

/**
 * Public configuration. Safe for the browser bundle.
 *
 * `process.env.NEXT_PUBLIC_*` must be read literally so Next.js can inline it.
 * Never add a secret here. Anything with the NEXT_PUBLIC_ prefix ships to every visitor.
 */

export type PublicSupabaseEnv = {
  url: string;
  publishableKey: string;
};

/** Decodes the `role` claim of a legacy JWT-format key. Returns null if the key is not a JWT. */
export function jwtRoleClaim(key: string): string | null {
  const parts = key.split(".");
  if (parts.length !== 3) return null;
  try {
    // atob, not Buffer: this module is also bundled for the browser.
    const base64 = (parts[1] ?? "").replace(/-/g, "+").replace(/_/g, "/");
    const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, "=");
    const payload = JSON.parse(atob(padded)) as { role?: unknown };
    return typeof payload.role === "string" ? payload.role : null;
  } catch {
    return null;
  }
}

/** True when a key is a secret or service-role key. Those must never reach the browser. */
export function isSecretSupabaseKey(key: string): boolean {
  return key.startsWith("sb_secret_") || jwtRoleClaim(key) === "service_role";
}

const publicSupabaseEnvSchema = z.object({
  NEXT_PUBLIC_SUPABASE_URL: z.url({
    error: "NEXT_PUBLIC_SUPABASE_URL is missing or is not a valid URL.",
  }),
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: z
    .string({ error: "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY is missing." })
    .min(1, { error: "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY is missing." })
    .refine((key) => !isSecretSupabaseKey(key), {
      error:
        "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY holds a secret or service-role key. Use the publishable key only.",
    }),
});

/** Validates a raw environment map. Throws with every problem listed, so missing variables fail loudly. */
export function parsePublicSupabaseEnv(
  source: Record<string, string | undefined>,
): PublicSupabaseEnv {
  const result = publicSupabaseEnvSchema.safeParse(source);
  if (!result.success) {
    const messages = result.error.issues.map((issue) => issue.message);
    throw new Error(`Supabase configuration is invalid. ${messages.join(" ")}`);
  }
  return {
    url: result.data.NEXT_PUBLIC_SUPABASE_URL,
    publishableKey: result.data.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  };
}

export function getPublicSupabaseEnv(): PublicSupabaseEnv {
  return parsePublicSupabaseEnv({
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  });
}

/**
 * Public origin used to build links in auth emails. Taken from configuration,
 * never from the request Host header, so a crafted request cannot change the link target.
 */
export function parseSiteOrigin(value: string | undefined, production: boolean): string {
  const raw = value?.trim();
  const url = raw && URL.canParse(raw) ? new URL(raw) : null;
  if (!url || !["http:", "https:"].includes(url.protocol) || url.username || url.password ||
      url.pathname !== "/" || url.search || url.hash) {
    throw new Error("NEXT_PUBLIC_SITE_URL must be a site origin without a path, credentials or query.");
  }
  if (production && (url.protocol !== "https:" ||
      /(^|\.)localhost\.?$|^127\.|^0\.0\.0\.0$|^\[::1\]$/i.test(url.hostname))) {
    throw new Error("Set NEXT_PUBLIC_SITE_URL to the public HTTPS origin before deploying.");
  }
  return url.origin;
}

export function getSiteUrl(): string {
  return parseSiteOrigin(process.env.NEXT_PUBLIC_SITE_URL, process.env.VERCEL_ENV === "production");
}
