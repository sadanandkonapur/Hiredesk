import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/page-header";
import { SectionCard } from "@/components/layout/section-card";
import { PRIVACY_NOTICE_VERSION } from "@/config/legal";

export const metadata: Metadata = {
  title: "Privacy notice",
};

/**
 * Covers only what the current phase collects. Each new feature that stores personal
 * data must add its purpose here before it ships (docs/DATABASE_SCHEMA.md, section 8).
 */
export default function PrivacyPage() {
  return (
    <div className="flex flex-col gap-10">
      <PageHeader
        title="Privacy notice"
        description={`Version ${PRIVACY_NOTICE_VERSION}. This is a draft for review before public launch.`}
      />

      <SectionCard heading="What we collect when you create an account">
        <ul className="list-disc space-y-2 pl-5 text-sm text-foreground">
          <li>Your name, email address and the role you choose (individual or recruiter).</li>
          <li>
            Your password. Supabase Auth stores it in hashed form. HireDesk does not store or log
            your password.
          </li>
          <li>A record of this notice version and the time you agreed to it.</li>
          <li>
            Audit events such as account created, email confirmed and profile set up. These record
            the action and the account involved. They do not contain your content.
          </li>
        </ul>
      </SectionCard>

      <SectionCard heading="Why we use it">
        <ul className="list-disc space-y-2 pl-5 text-sm text-foreground">
          <li>To create and secure your account, and to log you in.</li>
          <li>To send confirmation and password reset emails.</li>
          <li>To keep an audit trail that protects accounts and the platform.</li>
        </ul>
      </SectionCard>

      <SectionCard heading="What we do not do yet">
        <ul className="list-disc space-y-2 pl-5 text-sm text-foreground">
          <li>We do not publish your profile. Nothing is visible to other people.</li>
          <li>We do not run AI on your data.</li>
          <li>We do not ask for government identifiers such as Aadhaar, PAN or passport numbers.</li>
        </ul>
      </SectionCard>

      <SectionCard heading="Your choices">
        <p className="text-sm text-foreground">
          You can change your name and headline. Export and deletion of your data, and withdrawing
          consent, are planned for the individual profile phase. Until then, privacy requests cannot
          be made through the product, and the contact method is added before launch.
        </p>
      </SectionCard>

      <SectionCard heading="Before public launch">
        <p className="text-sm text-foreground-muted">
          The following are confirmed before launch: the list of service providers that process data,
          retention periods, and the contact details for privacy requests. This notice will be
          reviewed and its version updated when they are.
        </p>
      </SectionCard>
    </div>
  );
}
