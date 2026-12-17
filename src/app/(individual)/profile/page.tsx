import type { Metadata } from "next";
import { CompletionCard } from "@/components/profile/completion-card";
import { EducationSection } from "@/components/profile/education-section";
import { PhotoForm } from "@/components/profile/photo-form";
import { ProfileDetailsForm } from "@/components/profile/profile-details-form";
import { WorkExperienceSection } from "@/components/profile/work-experience-section";
import { PageHeader } from "@/components/layout/page-header";
import { SectionCard } from "@/components/layout/section-card";
import { requireAccess } from "@/lib/auth/guards";
import { computeCompletion } from "@/lib/profile/completion";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import {
  createPhotoUrl,
  loadEducations,
  loadProfileDetails,
  loadWorkExperiences,
} from "@/services/profile";

export const metadata: Metadata = {
  title: "Profile",
};

/**
 * Profile core: photo, details, education and work experience. Every value is read from the
 * database through the signed-in user's session, so RLS applies. Empty sections show an empty state.
 */
export default async function ProfilePage() {
  // Checked again here: a layout does not re-run on client-side navigation.
  const access = await requireAccess("individual");
  if (!access.ok) return null;

  const userId = access.snapshot.userId;
  if (!userId) return null;

  const supabase = await createServerSupabaseClient();
  const [details, educations, experiences] = await Promise.all([
    loadProfileDetails(supabase, userId),
    loadEducations(supabase, userId),
    loadWorkExperiences(supabase, userId),
  ]);

  const photoUrl = details?.photoPath ? await createPhotoUrl(supabase, details.photoPath) : null;

  const completion = computeCompletion({
    fullName: details?.fullName ?? null,
    headline: details?.headline ?? null,
    about: details?.about ?? null,
    location: details?.location ?? null,
    workPreferences: details?.workPreferences ?? [],
    careerGoals: details?.careerGoals ?? null,
    hasPhoto: Boolean(details?.photoPath),
    educationCount: educations.length,
    experienceCount: experiences.length,
    githubUrl: details?.githubUrl ?? null,
    portfolioUrl: details?.portfolioUrl ?? null,
  });

  return (
    <div className="flex flex-col gap-10">
      <PageHeader
        title="Your profile"
        description="Only you can see this page for now. Public visibility controls arrive with the portfolio."
      />

      <CompletionCard result={completion} />

      <SectionCard heading="Photo" description="Optional. Stored privately and shown to you through a link that expires.">
        <PhotoForm photoUrl={photoUrl} />
      </SectionCard>

      <SectionCard heading="Details" description="Headline, about, location, work preferences and links.">
        <ProfileDetailsForm
          defaults={{
            headline: details?.headline ?? null,
            about: details?.about ?? null,
            location: details?.location ?? null,
            preferredLocations: details?.preferredLocations ?? [],
            workPreferences: details?.workPreferences ?? [],
            careerGoals: details?.careerGoals ?? null,
            githubUrl: details?.githubUrl ?? null,
            portfolioUrl: details?.portfolioUrl ?? null,
          }}
        />
      </SectionCard>

      <SectionCard heading="Education" description="Schools, colleges and courses. Newest first.">
        <EducationSection entries={educations} />
      </SectionCard>

      <SectionCard heading="Work experience" description="Roles you have held. Newest first.">
        <WorkExperienceSection entries={experiences} />
      </SectionCard>
    </div>
  );
}
