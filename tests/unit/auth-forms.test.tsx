import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  push: vi.fn(),
  signUpAction: vi.fn(),
  signInAction: vi.fn(),
  requestPasswordResetAction: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: mocks.push, refresh: vi.fn(), replace: vi.fn(), back: vi.fn() }),
}));

vi.mock("@/features/auth/actions", () => ({
  signUpAction: mocks.signUpAction,
  signInAction: mocks.signInAction,
  requestPasswordResetAction: mocks.requestPasswordResetAction,
  resendVerificationAction: vi.fn(),
  completeOnboardingAction: vi.fn(),
  resetPasswordAction: vi.fn(),
}));

import { ForgotPasswordForm } from "@/components/auth/forgot-password-form";
import { LoginForm } from "@/components/auth/login-form";
import { RegisterForm } from "@/components/auth/register-form";
import { ResendVerificationForm } from "@/components/auth/resend-verification-form";
import { OnboardingForm } from "@/components/auth/onboarding-form";

beforeEach(() => {
  sessionStorage.clear();
  mocks.push.mockReset();
  mocks.signUpAction.mockReset();
  mocks.signInAction.mockReset();
  mocks.requestPasswordResetAction.mockReset();
});

describe("RegisterForm", () => {
  it("preserves a recruiter’s role from registration through onboarding", () => {
    const { unmount } = render(<RegisterForm initialRole="recruiter" />);
    expect(screen.getByRole("radio", { name: /recruiter/i })).toBeChecked();
    unmount();
    render(<OnboardingForm defaultRole="recruiter" defaultName="Ravi" />);
    expect(screen.getByRole("radio", { name: /recruiter/i })).toBeChecked();
  });
  it("shows a message for every empty required field and sends nothing to the server", async () => {
    const user = userEvent.setup();
    render(<RegisterForm />);

    await user.click(screen.getByRole("button", { name: "Create account" }));

    expect(await screen.findByText("Enter your name.")).toBeInTheDocument();
    expect(screen.getByText("Enter your email address.")).toBeInTheDocument();
    expect(screen.getByText("Use at least 12 characters.")).toBeInTheDocument();
    expect(screen.getByText(/agree to the privacy notice/)).toBeInTheDocument();
    expect(mocks.signUpAction).not.toHaveBeenCalled();
  });

  it("links every field to its label and marks invalid fields", async () => {
    const user = userEvent.setup();
    render(<RegisterForm />);
    await user.click(screen.getByRole("button", { name: "Create account" }));

    const email = await screen.findByLabelText("Email");
    expect(email).toHaveAttribute("aria-invalid", "true");
    expect(email).toHaveAccessibleDescription("Enter your email address.");
  });

  it("links the consent text to the privacy notice", () => {
    render(<RegisterForm />);
    expect(screen.getByRole("link", { name: "privacy notice" })).toHaveAttribute("href", "/privacy");
  });

  it("moves to verification and prevents immediate resends after registration", async () => {
    mocks.signUpAction.mockResolvedValueOnce({
      status: "ok",
      message: "Check your email to confirm your address. Then return here to log in.",
      redirectTo: "/verify-email",
    });
    const user = userEvent.setup();
    render(<RegisterForm />);

    await user.type(screen.getByLabelText("Full name"), "Asha Rao");
    await user.type(screen.getByLabelText("Email"), "asha@example.com");
    await user.type(screen.getByLabelText("Password"), "correct horse battery");
    await user.click(screen.getByRole("checkbox"));
    await user.click(screen.getByRole("button", { name: "Create account" }));

    await waitFor(() => expect(mocks.signUpAction).toHaveBeenCalledTimes(1));
    expect(mocks.signUpAction.mock.calls[0]?.[0]).toMatchObject({
      fullName: "Asha Rao",
      email: "asha@example.com",
      primaryRole: "individual",
      acceptedPrivacy: true,
    });
    expect(await screen.findByText(/Check your email to confirm/)).toBeInTheDocument();
    expect(mocks.push).toHaveBeenCalledWith("/verify-email");
    render(<ResendVerificationForm />);
    expect(await screen.findByRole("button", { name: /Send again in/ })).toBeDisabled();
    expect(JSON.stringify(sessionStorage)).not.toContain("asha@example.com");
  });

  it("keeps signup throttling across a remount without blocking password login", async () => {
    mocks.signUpAction.mockResolvedValueOnce({
      status: "error", message: "Confirmation emails are temporarily limited.", retryAfterSeconds: 85,
    });
    const user = userEvent.setup();
    const view = render(<RegisterForm />);
    await user.type(screen.getByLabelText("Full name"), "Asha Rao");
    await user.type(screen.getByLabelText("Email"), "asha@example.com");
    await user.type(screen.getByLabelText("Password"), "correct horse battery");
    await user.click(screen.getByRole("checkbox"));
    await user.click(screen.getByRole("button", { name: "Create account" }));
    expect(await screen.findByRole("button", { name: "Try again in 85s" })).toBeDisabled();
    view.unmount();
    render(<RegisterForm />);
    expect(await screen.findByRole("button", { name: /Try again in/ })).toBeDisabled();
    render(<LoginForm />);
    expect(screen.getByRole("button", { name: "Log in" })).toBeEnabled();
  });

  it("places a server field error on the matching input", async () => {
    mocks.signUpAction.mockResolvedValueOnce({
      status: "error",
      message: "Check the highlighted fields.",
      fieldErrors: { password: "Choose a stronger password." },
    });
    const user = userEvent.setup();
    render(<RegisterForm />);

    await user.type(screen.getByLabelText("Full name"), "Asha Rao");
    await user.type(screen.getByLabelText("Email"), "asha@example.com");
    await user.type(screen.getByLabelText("Password"), "correct horse battery");
    await user.click(screen.getByRole("checkbox"));
    await user.click(screen.getByRole("button", { name: "Create account" }));

    expect(await screen.findByText("Choose a stronger password.")).toBeInTheDocument();
  });
});

describe("LoginForm", () => {
  it("can reveal and hide the password without submitting it", async () => {
    const user = userEvent.setup();
    render(<LoginForm />);
    const password = screen.getByLabelText("Password");
    expect(password).toHaveAttribute("type", "password");
    await user.click(screen.getByRole("button", { name: "Show password" }));
    expect(password).toHaveAttribute("type", "text");
    await user.click(screen.getByRole("button", { name: "Hide password" }));
    expect(password).toHaveAttribute("type", "password");
    expect(mocks.signInAction).not.toHaveBeenCalled();
  });
  it("sends only one request for concurrent submits and permits a retry on invalid credentials", async () => {
    const user = userEvent.setup();
    const { container } = render(<LoginForm />);
    await user.type(screen.getByLabelText("Email"), "asha@example.com");
    await user.type(screen.getByLabelText("Password"), "wrong-password-here");
    let finish!: () => void;
    mocks.signInAction.mockReturnValueOnce(new Promise((resolve) => {
      finish = () => resolve({ status: "error", message: "Incorrect credentials" });
    }));
    const form = container.querySelector("form")!;
    await act(async () => {
      fireEvent.submit(form);
      fireEvent.submit(form);
    });
    expect(mocks.signInAction).toHaveBeenCalledTimes(1);
    await act(async () => finish());
    expect(screen.getByRole("button", { name: "Log in" })).toBeEnabled();
  });

  it("shows the generic error from the server in an alert", async () => {
    mocks.signInAction.mockResolvedValueOnce({
      status: "error",
      message: "Email or password is incorrect.",
    });
    const user = userEvent.setup();
    render(<LoginForm />);

    await user.type(screen.getByLabelText("Email"), "asha@example.com");
    await user.type(screen.getByLabelText("Password"), "wrong-password-here");
    await user.click(screen.getByRole("button", { name: "Log in" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Email or password is incorrect.");
  });

  it("requires an email before contacting the server", async () => {
    const user = userEvent.setup();
    render(<LoginForm />);
    await user.click(screen.getByRole("button", { name: "Log in" }));
    expect(await screen.findByText("Enter your email address.")).toBeInTheDocument();
    expect(mocks.signInAction).not.toHaveBeenCalled();
  });
});

describe("ForgotPasswordForm", () => {
  it("shows the same neutral confirmation the action returns", async () => {
    const neutral = {
      status: "ok" as const,
      message: "If an account exists for that email, we have sent password reset instructions. Check your inbox.",
    };
    mocks.requestPasswordResetAction.mockResolvedValueOnce(neutral);
    const user = userEvent.setup();
    render(<ForgotPasswordForm />);

    await user.type(screen.getByLabelText("Email"), "nobody@example.com");
    await user.click(screen.getByRole("button", { name: "Send reset instructions" }));

    expect(await screen.findByRole("status")).toHaveTextContent(neutral.message);
  });
});
