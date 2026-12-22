"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { signInAction } from "@/features/auth/actions";
import { useAuthSubmit } from "./use-auth-submit";
import { loginSchema, type LoginInput } from "@/lib/validations/auth";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { TextField } from "@/components/ui/text-field";
import { PasswordField } from "./password-field";
import { applyServerFieldErrors } from "@/components/auth/register-form";

export function LoginForm({ next }: { next?: string }) {
  const router = useRouter();
  const { submit, pending, remaining, disabled, result } = useAuthSubmit("login");
  const [navigating, setNavigating] = useState(false);

  useEffect(() => {
    if (typeof router.prefetch !== "function") return;
    router.prefetch(next || "/dashboard");
    router.prefetch("/recruiter");
    router.prefetch("/onboarding");
  }, [router, next]);

  const form = useForm<LoginInput>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "" },
  });
  const { register, handleSubmit, formState, setError } = form;

  async function onSubmit(values: LoginInput) {
    const response = await submit(() => signInAction(values, next ?? null));
    if (!response) return;
    if (response.status === "error") {
      applyServerFieldErrors(setError, response.fieldErrors);
      return;
    }
    if (response.redirectTo) {
      setNavigating(true);
      router.replace(response.redirectTo);
    }
  }

  return (
    <form noValidate onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-6">
      {result ? (
        <Alert tone={result.status === "ok" ? "success" : "error"}>{result.message}</Alert>
      ) : null}

      <TextField
        id="email"
        label="Email"
        type="email"
        autoComplete="email"
        inputMode="email"
        error={formState.errors.email?.message}
        {...register("email")}
      />

      <PasswordField
        id="password"
        label="Password"
        autoComplete="current-password"
        error={formState.errors.password?.message}
        {...register("password")}
      />

      <div className="flex flex-col gap-4">
        <Link href="/forgot-password" className="self-end text-sm font-medium text-accent underline underline-offset-2">
          Forgot your password?
        </Link>
        <Button type="submit" disabled={disabled || navigating} className="w-full">
          {pending || navigating ? "Logging in…" : remaining ? `Try again in ${remaining}s` : "Log in"}
        </Button>
      </div>

      <p className="text-sm text-foreground-muted">
        New to HireDesk?{" "}
        <Link href="/register" className="font-medium text-accent underline underline-offset-2">
          Create an account
        </Link>
      </p>
    </form>
  );
}
