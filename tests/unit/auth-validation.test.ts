import { describe, expect, it } from "vitest";
import {
  forgotPasswordSchema,
  loginSchema,
  onboardingSchema,
  PASSWORD_MAX_BYTES,
  PASSWORD_MIN_LENGTH,
  registerSchema,
  resetPasswordSchema,
} from "@/lib/validations/auth";

const validRegister = {
  fullName: "Asha Rao",
  email: "asha@example.com",
  password: "correct horse battery",
  primaryRole: "individual",
  acceptedPrivacy: true,
};

function messagesFor(result: { success: boolean; error?: { issues: { path: PropertyKey[]; message: string }[] } }) {
  if (result.success || !result.error) return {};
  return Object.fromEntries(result.error.issues.map((issue) => [String(issue.path[0]), issue.message]));
}

describe("registerSchema", () => {
  it("accepts a complete valid registration", () => {
    expect(registerSchema.safeParse(validRegister).success).toBe(true);
  });

  it("requires explicit privacy consent", () => {
    const result = registerSchema.safeParse({ ...validRegister, acceptedPrivacy: false });
    expect(messagesFor(result).acceptedPrivacy).toMatch(/agree to the privacy notice/);
  });

  it("rejects a role outside the allowlist", () => {
    const result = registerSchema.safeParse({ ...validRegister, primaryRole: "admin" });
    expect(result.success).toBe(false);
  });

  it("rejects a malformed email", () => {
    const result = registerSchema.safeParse({ ...validRegister, email: "not-an-email" });
    expect(messagesFor(result).email).toBe("Enter a valid email address.");
  });

  it("enforces the minimum password length", () => {
    const result = registerSchema.safeParse({ ...validRegister, password: "short" });
    expect(messagesFor(result).password).toBe(`Use at least ${PASSWORD_MIN_LENGTH} characters.`);
  });

  it("enforces the 72-byte maximum by bytes, not characters", () => {
    // 30 euro signs are 90 bytes in UTF-8 but only 30 characters.
    const password = "€".repeat(30);
    const result = registerSchema.safeParse({ ...validRegister, password });
    expect(messagesFor(result).password).toBe(`Use ${PASSWORD_MAX_BYTES} bytes or fewer.`);
  });

  it("accepts a password of exactly 72 bytes", () => {
    const password = "a".repeat(PASSWORD_MAX_BYTES);
    expect(registerSchema.safeParse({ ...validRegister, password }).success).toBe(true);
  });

  it("rejects a password that is only spaces", () => {
    const password = " ".repeat(PASSWORD_MIN_LENGTH);
    const result = registerSchema.safeParse({ ...validRegister, password });
    expect(result.success).toBe(false);
  });

  it("rejects a password equal to the email, ignoring case", () => {
    const email = "Someone.Long@example.com";
    const result = registerSchema.safeParse({
      ...validRegister,
      email,
      password: "someone.long@example.com",
    });
    expect(messagesFor(result).password).toBe("Your password cannot be your email address.");
  });

  it("trims the name before checking it", () => {
    const result = registerSchema.safeParse({ ...validRegister, fullName: "    " });
    expect(messagesFor(result).fullName).toBe("Enter your name.");
  });

  it("rejects a name longer than 120 characters", () => {
    const result = registerSchema.safeParse({ ...validRegister, fullName: "x".repeat(121) });
    expect(result.success).toBe(false);
  });
});

describe("loginSchema", () => {
  it("does not apply the password policy to existing passwords", () => {
    expect(loginSchema.safeParse({ email: "a@example.com", password: "x" }).success).toBe(true);
  });

  it("requires a password", () => {
    const result = loginSchema.safeParse({ email: "a@example.com", password: "" });
    expect(messagesFor(result).password).toBe("Enter your password.");
  });
});

describe("forgotPasswordSchema", () => {
  it("accepts a valid email and rejects an empty one", () => {
    expect(forgotPasswordSchema.safeParse({ email: "a@example.com" }).success).toBe(true);
    expect(forgotPasswordSchema.safeParse({ email: "" }).success).toBe(false);
  });
});

describe("resetPasswordSchema", () => {
  it("requires the two passwords to match", () => {
    const result = resetPasswordSchema.safeParse({
      password: "correct horse battery",
      confirmPassword: "correct horse batterY",
    });
    expect(messagesFor(result).confirmPassword).toBe("The passwords do not match.");
  });

  it("applies the password policy", () => {
    const result = resetPasswordSchema.safeParse({ password: "short", confirmPassword: "short" });
    expect(result.success).toBe(false);
  });
});

describe("onboardingSchema", () => {
  it("accepts an empty headline", () => {
    expect(
      onboardingSchema.safeParse({ fullName: "Asha", headline: "", primaryRole: "recruiter" }).success,
    ).toBe(true);
  });

  it("rejects a headline over 120 characters", () => {
    const result = onboardingSchema.safeParse({
      fullName: "Asha",
      headline: "h".repeat(121),
      primaryRole: "individual",
    });
    expect(result.success).toBe(false);
  });
});
