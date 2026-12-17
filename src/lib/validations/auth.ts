import { z } from "zod";

/**
 * Shared by React Hook Form on the client and by Server Actions on the server.
 * Server actions parse their input again. Nothing here is trusted on its own.
 *
 * Password policy (documented in docs/SECURITY.md):
 * - at least 12 characters
 * - at most 72 bytes (the bcrypt input limit, so longer passwords are not silently truncated)
 * - must not equal the account email, ignoring case
 * - no composition rules (NIST SP 800-63B). Breached-password screening is not implemented yet.
 */

export const PASSWORD_MIN_LENGTH = 12;
export const PASSWORD_MAX_BYTES = 72;
export const NAME_MAX_LENGTH = 120;
export const HEADLINE_MAX_LENGTH = 120;
export const EMAIL_MAX_LENGTH = 254;

export const PRIMARY_ROLES = ["individual", "recruiter"] as const;
export type PrimaryRole = (typeof PRIMARY_ROLES)[number];

const email = z
  .string({ error: "Enter your email address." })
  .trim()
  .min(1, { error: "Enter your email address." })
  .max(EMAIL_MAX_LENGTH, { error: "Email must be 254 characters or fewer." })
  .pipe(z.email({ error: "Enter a valid email address." }));

export const passwordSchema = z
  .string({ error: "Enter a password." })
  .min(PASSWORD_MIN_LENGTH, {
    error: `Use at least ${PASSWORD_MIN_LENGTH} characters.`,
  })
  .refine((value) => new TextEncoder().encode(value).length <= PASSWORD_MAX_BYTES, {
    error: `Use ${PASSWORD_MAX_BYTES} bytes or fewer.`,
  })
  .refine((value) => value.trim().length > 0, {
    error: "A password cannot be only spaces.",
  });

const fullName = z
  .string({ error: "Enter your name." })
  .trim()
  .min(1, { error: "Enter your name." })
  .max(NAME_MAX_LENGTH, { error: `Name must be ${NAME_MAX_LENGTH} characters or fewer.` });

const headline = z
  .string()
  .trim()
  .max(HEADLINE_MAX_LENGTH, {
    error: `Headline must be ${HEADLINE_MAX_LENGTH} characters or fewer.`,
  })
  .optional();

const primaryRole = z.enum(PRIMARY_ROLES, {
  error: "Choose individual or recruiter.",
});

export const registerSchema = z
  .object({
    fullName,
    email,
    password: passwordSchema,
    primaryRole,
    acceptedPrivacy: z.boolean().refine((value) => value === true, {
      error: "Confirm that you agree to the privacy notice to create an account.",
    }),
  })
  .superRefine((value, ctx) => {
    if (value.password.toLowerCase() === value.email.toLowerCase()) {
      ctx.addIssue({
        code: "custom",
        path: ["password"],
        message: "Your password cannot be your email address.",
      });
    }
  });

export const loginSchema = z.object({
  email,
  // Login does not apply the password policy. Existing passwords must still work.
  password: z.string({ error: "Enter your password." }).min(1, { error: "Enter your password." }),
});

export const forgotPasswordSchema = z.object({ email });

export const resendVerificationSchema = z.object({ email });

export const resetPasswordSchema = z
  .object({
    password: passwordSchema,
    confirmPassword: z.string({ error: "Confirm your new password." }),
  })
  .refine((value) => value.password === value.confirmPassword, {
    path: ["confirmPassword"],
    error: "The passwords do not match.",
  });

export const onboardingSchema = z.object({
  fullName,
  headline,
  primaryRole,
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>;
export type ResendVerificationInput = z.infer<typeof resendVerificationSchema>;
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;
export type OnboardingInput = z.infer<typeof onboardingSchema>;
