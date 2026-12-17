import type { Metadata } from "next";
import { ForgotPasswordForm } from "@/components/auth/forgot-password-form";
import { PageHeader } from "@/components/layout/page-header";

export const metadata: Metadata = {
  title: "Forgot password",
};

export default function ForgotPasswordPage() {
  return (
    <div className="mx-auto flex w-full max-w-md flex-col gap-8">
      <PageHeader
        title="Reset your password"
        description="Enter your email address. If an account exists, we send a link to choose a new password."
      />
      <ForgotPasswordForm />
    </div>
  );
}
