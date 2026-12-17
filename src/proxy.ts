import type { NextRequest } from "next/server";
import { redirectKeepingSession, updateSession } from "@/lib/supabase/proxy";

/**
 * Next.js 16 renamed middleware.ts to proxy.ts. This file refreshes the Supabase
 * session and sends signed-out visitors away from protected routes.
 *
 * It is the first gate, not the only one. Every protected layout also checks
 * the session on the server, because a matcher can be bypassed by a route change.
 */

const PROTECTED_PATH = /^\/(dashboard|recruiter|admin|onboarding)(\/|$)/;

export async function proxy(request: NextRequest) {
  const { response, signedIn } = await updateSession(request);
  const pathname = request.nextUrl.pathname;

  if (!signedIn && PROTECTED_PATH.test(pathname)) {
    const login = new URL("/login", request.url);
    login.searchParams.set("next", pathname);
    return redirectKeepingSession(response, login);
  }

  return response;
}

// Only routes that need the session. Public pages (marketing, login, register)
// are excluded so they do not depend on Supabase configuration to render.
export const config = {
  matcher: [
    "/dashboard/:path*",
    "/recruiter/:path*",
    "/admin/:path*",
    "/onboarding",
    "/reset-password",
    "/verify-email",
  ],
};
