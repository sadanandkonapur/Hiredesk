"use client";

import { useAuthSubmit } from "./use-auth-submit";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { resendVerificationAction } from "@/features/auth/actions";
import { resendVerificationSchema, type ResendVerificationInput } from "@/lib/validations/auth";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { TextField } from "@/components/ui/text-field";

export function ResendVerificationForm() {
  const { submit, pending, remaining, disabled, result } = useAuthSubmit("confirmation");

  const form = useForm<ResendVerificationInput>({
    resolver: zodResolver(resendVerificationSchema),
    defaultValues: { email: "" },
  });
  const { register, handleSubmit, formState } = form;

  async function onSubmit(values: ResendVerificationInput) {
    await submit(() => resendVerificationAction(values));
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

      <Button type="submit" variant="secondary" disabled={disabled} className="w-full md:w-auto">
        {pending ? "Sending…" : remaining ? `Send again in ${remaining}s` : "Send a new confirmation email"}
      </Button>
    </form>
  );
}
