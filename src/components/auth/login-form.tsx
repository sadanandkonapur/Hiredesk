"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { signInAction, type ActionResult } from "@/features/auth/actions";
import { loginSchema, type LoginInput } from "@/lib/validations/auth";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { TextField } from "@/components/ui/text-field";
import { applyServerFieldErrors } from "@/components/auth/register-form";

export function LoginForm({ next }: { next?: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [result, setResult] = useState<ActionResult | null>(null);

  const form = useForm<LoginInput>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "" },
  });
  const { register, handleSubmit, formState, setError } = form;

  function onSubmit(values: LoginInput) {
    setResult(null);
    startTransition(async () => {
      const response = await signInAction(values, next ?? null);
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
        autoComplete="current-password"
        error={formState.errors.password?.message}
        {...register("password")}
      />

      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <Button type="submit" disabled={pending} className="w-full md:w-auto">
          {pending ? "Logging in…" : "Log in"}
        </Button>
        <Link href="/forgot-password" className="text-sm font-medium text-accent underline underline-offset-2">
          Forgot your password?
        </Link>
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
