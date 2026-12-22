import type { Metadata } from "next";
import { Alert } from "@/components/ui/alert";
import { LoginForm } from "@/components/auth/login-form";
import { PageHeader } from "@/components/layout/page-header";
import { redirectSignedInVisitor } from "@/lib/auth/guards";
import { safeNextPath } from "@/lib/auth/redirects";

export const metadata: Metadata = {
  title: "Log in",
};

type LoginPageProps = {
  searchParams: Promise<{ next?: string; reset?: string; error?: string }>;
};

export default async function LoginPage({ searchParams }: LoginPageProps) {
  await redirectSignedInVisitor();
  const params = await searchParams;
  const next = params.next ? safeNextPath(params.next, "") : "";

  return (
    <div className="mx-auto flex w-full max-w-md flex-col gap-6 rounded-lg border border-border bg-surface-raised p-5 sm:p-8">
      <PageHeader title="Log in" description="Sign in with the email and password you registered with." />

      {params.reset === "1" ? (
        <Alert tone="success">Your password is updated. Log in with your new password.</Alert>
      ) : null}
      {params.error === "link" ? (
        <Alert tone="error">
          We couldn’t open that link. Try the latest link in the browser where you requested it.
          If you already confirmed your email, log in below.
        </Alert>
      ) : null}

      <LoginForm next={next || undefined} />
    </div>
  );
}
