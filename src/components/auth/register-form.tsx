"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { useForm, type FieldValues, type Path, type UseFormSetError } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { signUpAction, type ActionResult } from "@/features/auth/actions";
import { registerSchema, type RegisterInput } from "@/lib/validations/auth";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { TextField } from "@/components/ui/text-field";
import { PRIVACY_NOTICE_VERSION } from "@/config/legal";

export function applyServerFieldErrors<T extends FieldValues>(
  setError: UseFormSetError<T>,
  fieldErrors: Record<string, string> | undefined,
) {
  if (!fieldErrors) return;
  for (const [name, message] of Object.entries(fieldErrors)) {
    setError(name as Path<T>, { type: "server", message });
  }
}

export function RegisterForm() {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [result, setResult] = useState<ActionResult | null>(null);

  const form = useForm<RegisterInput>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      fullName: "",
      email: "",
      password: "",
      primaryRole: "individual",
      acceptedPrivacy: false,
    },
  });

  const { register, handleSubmit, formState, setError, reset } = form;

  function onSubmit(values: RegisterInput) {
    setResult(null);
    startTransition(async () => {
      const response = await signUpAction(values);
      setResult(response);
      if (response.status === "error") {
        applyServerFieldErrors(setError, response.fieldErrors);
        return;
      }
      if (response.redirectTo) {
        router.push(response.redirectTo);
        return;
      }
      reset({ ...values, password: "" });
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
        id="email"
        label="Email"
        type="email"
        autoComplete="email"
        inputMode="email"
        error={formState.errors.email?.message}
        {...register("email")}
      />

      <TextField
        id="password"
        label="Password"
        type="password"
        autoComplete="new-password"
        hint="At least 12 characters. It cannot be your email address."
        error={formState.errors.password?.message}
        {...register("password")}
      />

      <fieldset className="flex flex-col gap-2">
        <legend className="text-sm font-medium text-foreground">I am joining as</legend>
        <label className="flex items-center gap-3 text-sm text-foreground">
          <input
            type="radio"
            value="individual"
            className="size-5 accent-accent"
            {...register("primaryRole")}
          />
          An individual looking for opportunities
        </label>
        <label className="flex items-center gap-3 text-sm text-foreground">
          <input
            type="radio"
            value="recruiter"
            className="size-5 accent-accent"
            {...register("primaryRole")}
          />
          A recruiter hiring for an organization
        </label>
        {formState.errors.primaryRole ? (
          <p className="text-sm text-danger">{formState.errors.primaryRole.message}</p>
        ) : null}
      </fieldset>

      <div className="flex flex-col gap-2">
        <label className="flex items-start gap-3 text-sm text-foreground">
          <input
            type="checkbox"
            aria-invalid={formState.errors.acceptedPrivacy ? true : undefined}
            aria-describedby={formState.errors.acceptedPrivacy ? "acceptedPrivacy-error" : undefined}
            className="mt-0.5 size-5 accent-accent"
            {...register("acceptedPrivacy")}
          />
          <span>
            I agree that HireDesk may process my name, email address and chosen role to create and
            secure my account, as described in the{" "}
            <Link href="/privacy" className="font-medium text-accent underline underline-offset-2">
              privacy notice
            </Link>{" "}
            (version {PRIVACY_NOTICE_VERSION}).
          </span>
        </label>
        {formState.errors.acceptedPrivacy ? (
          <p id="acceptedPrivacy-error" className="text-sm text-danger">
            {formState.errors.acceptedPrivacy.message}
          </p>
        ) : null}
      </div>

      <Button type="submit" disabled={pending} className="w-full md:w-auto">
        {pending ? "Creating account…" : "Create account"}
      </Button>

      <p className="text-sm text-foreground-muted">
        Already have an account?{" "}
        <Link href="/login" className="font-medium text-accent underline underline-offset-2">
          Log in
        </Link>
      </p>
    </form>
  );
}
