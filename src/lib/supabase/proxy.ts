import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { getPublicSupabaseEnv } from "@/lib/env/public";

const CACHE_HEADERS = ["cache-control", "expires", "pragma"] as const;

export type SessionUpdate = {
  /** Response that carries any refreshed session cookies. Return it or copy it onto another response. */
  response: NextResponse;
  /** True when getClaims() verified a signed-in session for this request. */
  signedIn: boolean;
};

/**
 * Refreshes the Supabase session for a request. Verifies the token with getClaims(),
 * which checks the signature. It never trusts the raw cookie.
 */
export async function updateSession(request: NextRequest): Promise<SessionUpdate> {
  const { url, publishableKey } = getPublicSupabaseEnv();
  let response = NextResponse.next({ request });

  const supabase = createServerClient(url, publishableKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers) {
        for (const { name, value } of cookiesToSet) {
          request.cookies.set(name, value);
        }
        response = NextResponse.next({ request });
        for (const { name, value, options } of cookiesToSet) {
          response.cookies.set(name, value, options);
        }
        for (const [key, value] of Object.entries(headers)) {
          response.headers.set(key, value);
        }
      },
    },
  });

  const { data } = await supabase.auth.getClaims();
  return { response, signedIn: Boolean(data?.claims) };
}

/** Builds a redirect that keeps the refreshed session cookies and cache headers. */
export function redirectKeepingSession(from: NextResponse, to: URL): NextResponse {
  const redirect = NextResponse.redirect(to);
  for (const cookie of from.cookies.getAll()) {
    redirect.cookies.set(cookie);
  }
  for (const header of CACHE_HEADERS) {
    const value = from.headers.get(header);
    if (value) redirect.headers.set(header, value);
  }
  return redirect;
}
