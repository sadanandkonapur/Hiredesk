import type { Metadata } from "next";
import { RegisterForm } from "@/components/auth/register-form";
import { PageHeader } from "@/components/layout/page-header";
import { redirectSignedInVisitor } from "@/lib/auth/guards";

export const metadata: Metadata = {
  title: "Create an account",
};

export default async function RegisterPage() {
  await redirectSignedInVisitor();

  return (
    <div className="mx-auto flex w-full max-w-md flex-col gap-8">
      <PageHeader
        title="Create an account"
        description="Individuals and recruiters register here. We send a confirmation email before your account opens."
      />
      <RegisterForm />
    </div>
  );
}
