"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { saveProfileDetailsAction, type ProfileActionResult } from "@/features/profile/actions";
import { WORK_PREFERENCE_LABELS, WORK_PREFERENCES, profileDetailsSchema, type ProfileDetailsInput } from "@/lib/validations/profile";
import { applyServerFieldErrors } from "@/components/auth/register-form";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { TextArea } from "@/components/ui/text-area";
import { TextField } from "@/components/ui/text-field";

export type ProfileDetailsDefaults = {
  headline: string | null;
  about: string | null;
  location: string | null;
  preferredLocations: string[];
  workPreferences: string[];
  careerGoals: string | null;
  githubUrl: string | null;
  portfolioUrl: string | null;
};

/** Saves the profile text fields as one section. Other sections save on their own. */
export function ProfileDetailsForm({ defaults }: { defaults: ProfileDetailsDefaults }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [result, setResult] = useState<ProfileActionResult | null>(null);

  const form = useForm<ProfileDetailsInput>({
    resolver: zodResolver(profileDetailsSchema),
    defaultValues: {
      headline: defaults.headline ?? "",
      about: defaults.about ?? "",
      location: defaults.location ?? "",
      preferredLocations: defaults.preferredLocations.join(", "),
      workPreferences: defaults.workPreferences.filter((value): value is (typeof WORK_PREFERENCES)[number] =>
        (WORK_PREFERENCES as readonly string[]).includes(value),
      ),
      careerGoals: defaults.careerGoals ?? "",
      githubUrl: defaults.githubUrl ?? "",
      portfolioUrl: defaults.portfolioUrl ?? "",
    },
  });
  const { register, handleSubmit, formState, setError } = form;

  function onSubmit(values: ProfileDetailsInput) {
    setResult(null);
    startTransition(async () => {
      const response = await saveProfileDetailsAction(values);
      setResult(response);
      if (response.status === "error") {
        applyServerFieldErrors(setError, response.fieldErrors);
        return;
      }
      router.refresh();
    });
  }

  return (
    <form noValidate onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-6">
      {result ? (
        <Alert tone={result.status === "ok" ? "success" : "error"}>{result.message}</Alert>
      ) : null}

      <TextField
        id="headline"
        label="Headline"
        autoComplete="off"
        hint="A short line about what you do or want to do."
        error={formState.errors.headline?.message}
        {...register("headline")}
      />

      <TextArea
        id="about"
        label="About"
        hint="A few sentences in your own words. Up to 2000 characters."
        error={formState.errors.about?.message}
        {...register("about")}
      />

      <TextField
        id="location"
        label="Current location"
        autoComplete="address-level2"
        error={formState.errors.location?.message}
        {...register("location")}
      />

      <TextField
        id="preferredLocations"
        label="Preferred locations"
        hint="Separate places with commas, for example Bengaluru, Pune, Remote. Up to 10."
        error={formState.errors.preferredLocations?.message}
        {...register("preferredLocations")}
      />

      <fieldset className="flex flex-col gap-2">
        <legend className="text-sm font-medium text-foreground">Work preferences</legend>
        {WORK_PREFERENCES.map((value) => (
          <label key={value} className="flex items-center gap-3 text-sm text-foreground">
            <input type="checkbox" value={value} className="size-5 accent-accent" {...register("workPreferences")} />
            {WORK_PREFERENCE_LABELS[value]}
          </label>
        ))}
        {formState.errors.workPreferences?.message ? (
          <p className="text-sm text-danger">{formState.errors.workPreferences.message}</p>
        ) : null}
      </fieldset>

      <TextArea
        id="careerGoals"
        label="Career goals"
        hint="What you are working toward. Up to 1000 characters."
        error={formState.errors.careerGoals?.message}
        {...register("careerGoals")}
      />

      <TextField
        id="githubUrl"
        label="GitHub link"
        type="url"
        inputMode="url"
        autoComplete="url"
        placeholder="https://github.com/your-name"
        error={formState.errors.githubUrl?.message}
        {...register("githubUrl")}
      />

      <TextField
        id="portfolioUrl"
        label="Portfolio link"
        type="url"
        inputMode="url"
        autoComplete="url"
        placeholder="https://your-site.example"
        hint="Must start with https://."
        error={formState.errors.portfolioUrl?.message}
        {...register("portfolioUrl")}
      />

      <Button type="submit" disabled={pending} className="w-full md:w-auto">
        {pending ? "Saving…" : "Save profile details"}
      </Button>
    </form>
  );
}
