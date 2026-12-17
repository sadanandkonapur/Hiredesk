/**
 * Profile completion. Computed only from stored fields, so the indicator cannot show progress
 * the database does not contain. Each rule is listed on the profile page with its "counts when" text.
 */

export type CompletionInput = {
  fullName: string | null;
  headline: string | null;
  about: string | null;
  location: string | null;
  workPreferences: readonly string[];
  careerGoals: string | null;
  hasPhoto: boolean;
  educationCount: number;
  experienceCount: number;
  githubUrl: string | null;
  portfolioUrl: string | null;
};

export type CompletionRule = {
  key: string;
  label: string;
  countsWhen: string;
  done: (input: CompletionInput) => boolean;
};

const filled = (value: string | null) => value !== null && value.trim().length > 0;

export const COMPLETION_RULES: readonly CompletionRule[] = [
  { key: "name", label: "Full name", countsWhen: "Your full name is saved.", done: (i) => filled(i.fullName) },
  { key: "headline", label: "Headline", countsWhen: "A headline is saved.", done: (i) => filled(i.headline) },
  { key: "about", label: "About", countsWhen: "An about section is saved.", done: (i) => filled(i.about) },
  { key: "location", label: "Location", countsWhen: "Your location is saved.", done: (i) => filled(i.location) },
  {
    key: "workPreferences",
    label: "Work preferences",
    countsWhen: "At least one of remote, hybrid or on-site is selected.",
    done: (i) => i.workPreferences.length > 0,
  },
  { key: "careerGoals", label: "Career goals", countsWhen: "Career goals are saved.", done: (i) => filled(i.careerGoals) },
  { key: "photo", label: "Profile photo", countsWhen: "A profile photo is uploaded.", done: (i) => i.hasPhoto },
  {
    key: "education",
    label: "Education",
    countsWhen: "At least one education entry is added.",
    done: (i) => i.educationCount > 0,
  },
  {
    key: "experience",
    label: "Work experience",
    countsWhen: "At least one work experience entry is added.",
    done: (i) => i.experienceCount > 0,
  },
  {
    key: "link",
    label: "GitHub or portfolio link",
    countsWhen: "A GitHub link or a portfolio link is saved.",
    done: (i) => filled(i.githubUrl) || filled(i.portfolioUrl),
  },
];

export type CompletionResult = {
  percent: number;
  completed: CompletionRule[];
  missing: CompletionRule[];
};

export function computeCompletion(input: CompletionInput): CompletionResult {
  const completed = COMPLETION_RULES.filter((rule) => rule.done(input));
  const missing = COMPLETION_RULES.filter((rule) => !rule.done(input));
  const percent = Math.round((completed.length / COMPLETION_RULES.length) * 100);
  return { percent, completed, missing };
}
