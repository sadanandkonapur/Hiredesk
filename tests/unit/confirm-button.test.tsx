import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ConfirmButton } from "@/components/ui/confirm-button";

afterEach(cleanup);

describe("ConfirmButton", () => {
  it("does nothing on the first click, and asks for confirmation", async () => {
    const onConfirm = vi.fn();
    render(<ConfirmButton label="Delete" confirmText="Delete the entry? This cannot be undone." onConfirm={onConfirm} />);

    await userEvent.click(screen.getByRole("button", { name: "Delete" }));

    expect(onConfirm).not.toHaveBeenCalled();
    expect(screen.getByText("Delete the entry? This cannot be undone.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Yes, delete" })).toBeInTheDocument();
  });

  it("runs the action only after the second, explicit confirmation", async () => {
    const onConfirm = vi.fn();
    render(<ConfirmButton label="Delete" confirmText="Delete the entry?" onConfirm={onConfirm} />);

    await userEvent.click(screen.getByRole("button", { name: "Delete" }));
    await userEvent.click(screen.getByRole("button", { name: "Yes, delete" }));

    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  it("cancel returns to the first step without running the action", async () => {
    const onConfirm = vi.fn();
    render(<ConfirmButton label="Delete" confirmText="Delete the entry?" onConfirm={onConfirm} />);

    await userEvent.click(screen.getByRole("button", { name: "Delete" }));
    await userEvent.click(screen.getByRole("button", { name: "Cancel" }));

    expect(onConfirm).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Delete" })).toBeInTheDocument();
  });

  it("disables the first button while an action is pending", () => {
    render(<ConfirmButton label="Delete" confirmText="Delete the entry?" onConfirm={vi.fn()} pending />);
    expect(screen.getByRole("button", { name: "Delete" })).toBeDisabled();
  });
});
