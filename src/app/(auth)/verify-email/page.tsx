import type { Metadata } from "next";
import Link from "next/link";
import { MailCheck } from "lucide-react";
import { ResendVerificationForm } from "@/components/auth/resend-verification-form";
import { PageHeader } from "@/components/layout/page-header";
import { SectionCard } from "@/components/layout/section-card";
import { getAccountSnapshot } from "@/lib/auth/guards";
import { destinationForProfile } from "@/lib/permissions/access";
import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Confirm your email",
};

/**
 * Shown until the email address is confirmed. A verified visitor is sent onward.
 * The workspace stays closed until verification, so this page is the only path forward.
 */
export default async function VerifyEmailPage() {
  const snapshot = await getAccountSnapshot();

  if (snapshot.state.signedIn && snapshot.state.emailVerified && snapshot.state.profile) {
    redirect(destinationForProfile(snapshot.state.profile));
  }

  return (
    <div className="mx-auto flex w-full max-w-md flex-col gap-8">
      <PageHeader
        title="Confirm your email"
        description="Check your inbox and spam folder. Open the latest confirmation link in the same browser you used to sign up."
      />

      <p className="text-sm text-foreground-muted">
        Already confirmed?{" "}
        <Link href="/login" className="font-medium text-accent underline underline-offset-2">
          Log in
        </Link>
      </p>
      <SectionCard heading="Didn’t get the email?" description="Allow a few minutes for delivery before requesting another link.">
        <div className="flex items-start gap-3 text-sm text-foreground-muted">
          <MailCheck className="mt-0.5 size-5 shrink-0 text-accent" aria-hidden="true" />
          <span>Links expire after a short time. The newest email is the one that works.</span>
        </div>
        <div className="mt-6">
          <ResendVerificationForm />
        </div>
      </SectionCard>
    </div>
  );
}
