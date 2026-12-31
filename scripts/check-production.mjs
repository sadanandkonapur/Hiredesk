import { createClient } from "@supabase/supabase-js";
import { isSecretSupabaseKey, parsePublicSupabaseEnv, parseSiteOrigin } from "../src/lib/env/public.ts";

// Read-only checks. Don't create test accounts or send email from a release check.
const env = process.env;
function check(ok, label) {
  console.log(`[${ok ? "PASS" : "BLOCKED"}] ${label}`);
  if (!ok) process.exitCode = 1;
}

async function main() {
  let origin;
  try {
    origin = parseSiteOrigin(env.NEXT_PUBLIC_SITE_URL, true);
    check(true, "Public HTTPS site origin");
  } catch {
    check(false, "Set NEXT_PUBLIC_SITE_URL to the deployed HTTPS origin.");
  }
  const { url, publishableKey } = parsePublicSupabaseEnv(env);
  const project = new URL(url);
  if (project.protocol !== "https:" || project.origin !== url.replace(/\/$/, "")) {
    check(false, "Use the HTTPS Supabase project origin.");
    return;
  }
  const options = {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { fetch: (input, init) => fetch(input, {
      ...init, signal: AbortSignal.timeout(10000), redirect: "error",
    }) },
  };
  const client = createClient(url, publishableKey, options);
  const settings = await options.global.fetch(`${project.origin}/auth/v1/settings`, {
    headers: { apikey: publishableKey },
  });
  const auth = settings.ok ? await settings.json() : null;
  check(auth?.external?.email && !auth.disable_signup && auth.mailer_autoconfirm === false,
    "Email registration with confirmation enabled");
  const samples = await client.from("opportunities").select("id").eq("is_sample", true).limit(1);
  check(!samples.error && samples.data.length === 0, "No public sample listings");
  const visibility = await client.rpc("is_open_opportunity", {
    p_id: "00000000-0000-0000-0000-000000000000",
  }, { get: true });
  if (visibility.error?.code === "PGRST202") {
    check(false, "Supabase cannot find is_open_opportunity(p_id). Verify 20261221160000_live_opportunities.sql and the PostgREST schema cache.");
  } else {
    check(!visibility.error && visibility.data === false, "Live opportunities eligibility check");
  }

  const portfolio = await client.rpc("get_public_portfolio", {
    p_handle: "non-existent-handle-999999",
  });
  check(!portfolio.error, "Public portfolio lookup responds");

  const secret = env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!secret || !isSecretSupabaseKey(secret)) {
    check(false, "Set the server-only Supabase key.");
  } else {
    const admin = createClient(url, secret, options);
    for (const table of ["profiles", "consents", "job_runs", "latex_documents"]) {
      const { error } = await admin.from(table).select("*", { head: true }).limit(1);
      check(!error, `Server access to ${table}`);
    }
  }

  const ref = /^([a-z0-9]+)\.supabase\.co$/.exec(project.hostname)?.[1];
  if (!env.SUPABASE_ACCESS_TOKEN || !ref) {
    check(false, "Auth configuration unverified. Check SMTP and redirect URLs in Supabase or run with a temporary management token.");
    return;
  }
  const res = await options.global.fetch(`https://api.supabase.com/v1/projects/${ref}/config/auth`, {
    headers: { Authorization: `Bearer ${env.SUPABASE_ACCESS_TOKEN}` },
  });
  if (!res.ok) {
    check(false, "Supabase Auth configuration could not be read.");
    return;
  }
  const config = await res.json();
  check(Boolean(config.smtp_host && config.smtp_admin_email) || config.hook_send_email_enabled === true,
    "Custom SMTP or email delivery hook enabled");
  check(Boolean(origin && config.site_url?.replace(/\/$/, "") === origin),
    "Supabase Auth Site URL matches the deployed origin");
  console.log("Also test signup, confirmation, login and password recovery with a non-team inbox.");
}

main().catch(() => check(false, "Check Supabase environment variables and network access."));
