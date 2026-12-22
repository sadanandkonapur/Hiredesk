import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/layout/page-header";
import { SectionCard } from "@/components/layout/section-card";
import { PRIVACY_NOTICE_VERSION } from "@/config/legal";

export const metadata: Metadata = {
  title: "Privacy notice",
};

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
            Audit events such as account creation and profile setup. These record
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

      <SectionCard heading="Your work and who can see it">
        <ul className="list-disc space-y-2 pl-5 text-sm text-foreground">
          <li>We store the education, work history, skills, evidence, projects, photos, resumes and document drafts you add.</li>
          <li>You choose whether to publish a portfolio and allow recruiters to find your profile. Anyone with the link can view a public portfolio.</li>
          <li>When you apply through HireDesk, the hiring team can review your application and any resume or note you include. We store application status, interview details and hiring team notes.</li>
          <li>External job links take you to the employer’s site. Information you submit there is handled under that site’s privacy policy.</li>
          <li>Participation in teams and communities can share your membership and requests with other participants.</li>
        </ul>
      </SectionCard>

      <SectionCard heading="AI and service providers">
        <p className="text-sm text-foreground">
          HireDesk uses Supabase for authentication, data and file storage. AI features can send
          relevant profile details, skills, job information and text you provide to a model provider.
          We may store AI results to show them again. Avoid including sensitive personal details in prompts.
        </p>
      </SectionCard>

      <SectionCard heading="Your choices">
        <p className="text-sm text-foreground">
          In <Link className="underline" href="/settings">privacy settings</Link> you can change
          visibility, review or withdraw recorded consents, export profile data and request account
          deletion. When you delete your account, applications are detached from your profile and
          scheduled for cleanup after 90 days. Deleting your account cannot remove copies already
          downloaded by others or applications submitted on external sites.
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
