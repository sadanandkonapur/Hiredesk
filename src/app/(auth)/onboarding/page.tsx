import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { OnboardingForm } from "@/components/auth/onboarding-form";
import { EmptyState } from "@/components/layout/empty-state";
import { PageHeader } from "@/components/layout/page-header";
import { requireVerifiedSession } from "@/lib/auth/guards";
import { destinationForProfile } from "@/lib/permissions/access";
import { AlertTriangle } from "lucide-react";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Set up your profile",
};

export default async function OnboardingPage() {
  const snapshot = await requireVerifiedSession();
  const profile = snapshot.state.profile;

  if (!profile) {
    return (
      <div className="mx-auto flex w-full max-w-md flex-col gap-8">
        <PageHeader title="Set up your profile" />
        <EmptyState
          icon={AlertTriangle}
          title="Your profile could not be loaded"
          description="Try again in a moment. If this keeps happening, contact support."
          action={{ label: "Back to home", href: "/" }}
        />
      </div>
    );
  }

  if (profile.onboarded) redirect(destinationForProfile(profile));

  return (
    <div className="mx-auto flex w-full max-w-md flex-col gap-8">
      <PageHeader
        title="Set up your profile"
        description="Tell us your name and how you are joining. You can change these later."
      />
      <OnboardingForm defaultName={snapshot.fullName ?? ""} defaultRole={profile.primaryRole} />
    </div>
  );
}
