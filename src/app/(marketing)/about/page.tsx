import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/page-header";
import { SectionCard } from "@/components/layout/section-card";
import { siteConfig } from "@/config/site";

export const metadata: Metadata = {
  title: "About",
};

const principles = [
  {
    heading: "Evidence is labeled honestly",
    text: "A link, a repository or a certificate is shown as your claim unless it has been checked. HireDesk never marks something as verified without a record of how it was verified.",
  },
  {
    heading: "AI suggests. You decide.",
    text: "AI tools can suggest wording, skills or next steps. Nothing changes your profile until you accept it. AI does not make hiring decisions.",
  },
  {
    heading: "Your data stays under your control",
    text: "You choose what is visible and who can see it. You can export or delete your data.",
  },
] as const;

export default function AboutPage() {
  return (
    <div className="flex flex-col gap-10">
      <PageHeader
        title={`About ${siteConfig.name}`}
        description="HireDesk is a career growth and talent discovery platform. It is being built in clear phases, and each phase is tested before the next one starts."
      />
      <div className="grid gap-6 md:grid-cols-3">
        {principles.map((principle) => (
          <SectionCard key={principle.heading} heading={principle.heading}>
            <p className="text-foreground-muted">{principle.text}</p>
          </SectionCard>
        ))}
      </div>
    </div>
  );
}
