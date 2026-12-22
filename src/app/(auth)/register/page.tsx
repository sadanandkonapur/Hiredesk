import type { Metadata } from "next";
import { RegisterForm } from "@/components/auth/register-form";
import { PageHeader } from "@/components/layout/page-header";
import { redirectSignedInVisitor } from "@/lib/auth/guards";

export const metadata: Metadata = {
  title: "Create an account",
};

export default async function RegisterPage({
  searchParams,
}: {
  searchParams: Promise<{ role?: string }>;
}) {
  await redirectSignedInVisitor();
  const recruiter = (await searchParams).role === "recruiter";

  return (
    <div className="mx-auto flex w-full max-w-lg flex-col gap-6 rounded-lg border border-border bg-surface-raised p-5 sm:p-8">
      <PageHeader
        title="Create an account"
        description="Choose how you’ll use HireDesk. Confirm your email to open your workspace."
      />
      <RegisterForm initialRole={recruiter ? "recruiter" : "individual"} />
    </div>
  );
}
