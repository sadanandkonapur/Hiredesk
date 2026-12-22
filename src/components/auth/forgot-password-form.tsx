"use client";

import { useAuthSubmit } from "./use-auth-submit";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { requestPasswordResetAction } from "@/features/auth/actions";
import { forgotPasswordSchema, type ForgotPasswordInput } from "@/lib/validations/auth";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { TextField } from "@/components/ui/text-field";

/** Always shows the neutral confirmation the action returns. Nothing here reveals whether the account exists. */
export function ForgotPasswordForm() {
  const { submit, pending, remaining, disabled, result } = useAuthSubmit("recovery");

  const form = useForm<ForgotPasswordInput>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: "" },
  });
  const { register, handleSubmit, formState } = form;

  async function onSubmit(values: ForgotPasswordInput) {
    await submit(() => requestPasswordResetAction(values));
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

      <Button type="submit" disabled={disabled} className="w-full md:w-auto">
        {pending ? "Sending…" : remaining ? `Send again in ${remaining}s` : "Send reset instructions"}
      </Button>
    </form>
  );
}
