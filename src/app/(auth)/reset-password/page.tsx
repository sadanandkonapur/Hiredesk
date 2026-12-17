import type { Metadata } from "next";
import Link from "next/link";
import { KeyRound } from "lucide-react";
import { ResetPasswordForm } from "@/components/auth/reset-password-form";
import { EmptyState } from "@/components/layout/empty-state";
import { PageHeader } from "@/components/layout/page-header";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Choose a new password",
};

/** The reset link opens a recovery session. Without one, the link has expired or was already used. */
export default async function ResetPasswordPage() {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return (
      <div className="mx-auto flex w-full max-w-md flex-col gap-8">
        <PageHeader title="Choose a new password" />
        <EmptyState
          icon={KeyRound}
          title="This reset link has expired"
          description="Reset links work once and expire after a short time. Request a new one."
          action={{ label: "Request a new link", href: "/forgot-password" }}
        />
      </div>
    );
  }

  return (
    <div className="mx-auto flex w-full max-w-md flex-col gap-8">
      <PageHeader
        title="Choose a new password"
        description="Use at least 12 characters. You will log in again after saving."
      />
      <ResetPasswordForm />
      <p className="text-sm text-foreground-muted">
        Changed your mind?{" "}
        <Link href="/login" className="font-medium text-accent underline underline-offset-2">
          Back to log in
        </Link>
      </p>
    </div>
  );
}
