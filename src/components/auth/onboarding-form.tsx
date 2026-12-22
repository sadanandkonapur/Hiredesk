"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { completeOnboardingAction, type ActionResult } from "@/features/auth/actions";
import { onboardingSchema, type OnboardingInput, type PrimaryRole } from "@/lib/validations/auth";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { TextField } from "@/components/ui/text-field";
import { applyServerFieldErrors } from "@/components/auth/register-form";

export function OnboardingForm({ defaultName, defaultRole }: { defaultName: string; defaultRole: PrimaryRole }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [result, setResult] = useState<ActionResult | null>(null);

  const form = useForm<OnboardingInput>({
    resolver: zodResolver(onboardingSchema),
    defaultValues: { fullName: defaultName, headline: "", primaryRole: defaultRole },
  });
  const { register, handleSubmit, formState, setError } = form;

  function onSubmit(values: OnboardingInput) {
    setResult(null);
    startTransition(async () => {
      const response = await completeOnboardingAction(values);
      setResult(response);
      if (response.status === "error") {
        applyServerFieldErrors(setError, response.fieldErrors);
        return;
      }
      if (response.redirectTo) router.push(response.redirectTo);
    });
  }

  return (
    <form noValidate onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-6">
      {result ? (
        <Alert tone={result.status === "ok" ? "success" : "error"}>{result.message}</Alert>
      ) : null}

      <TextField
        id="fullName"
        label="Full name"
        autoComplete="name"
        error={formState.errors.fullName?.message}
        {...register("fullName")}
      />

      <TextField
        id="headline"
        label="Headline (optional)"
        hint="A short line about what you do or want to do. You can change it later."
        error={formState.errors.headline?.message}
        {...register("headline")}
      />

      <fieldset className="flex flex-col gap-2">
        <legend className="text-sm font-medium text-foreground">I am joining as</legend>
        <label className="flex items-center gap-3 text-sm text-foreground">
          <input type="radio" value="individual" className="size-5 accent-accent" {...register("primaryRole")} />
          An individual looking for opportunities
        </label>
        <label className="flex items-center gap-3 text-sm text-foreground">
          <input type="radio" value="recruiter" className="size-5 accent-accent" {...register("primaryRole")} />
          A recruiter hiring for an organization
        </label>
      </fieldset>

      <Button type="submit" disabled={pending} className="w-full md:w-auto">
        {pending ? "Saving…" : "Save and continue"}
      </Button>
    </form>
  );
}
