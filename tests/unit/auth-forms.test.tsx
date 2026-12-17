import { render, screen, waitFor } from "@testing-library/react";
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

beforeEach(() => {
  mocks.push.mockReset();
  mocks.signUpAction.mockReset();
  mocks.signInAction.mockReset();
  mocks.requestPasswordResetAction.mockReset();
});

describe("RegisterForm", () => {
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

  it("submits valid values and shows the server confirmation message", async () => {
    mocks.signUpAction.mockResolvedValueOnce({
      status: "ok",
      message: "Check your email to confirm your address. Then return here to log in.",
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
    expect(mocks.push).not.toHaveBeenCalled();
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
