import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { ProductTour } from "@/components/marketing/product-tour";

describe("ProductTour", () => {
  it("shows one topic at a time and changes it on click", async () => {
    const user = userEvent.setup();
    render(<ProductTour />);
    expect(screen.getByRole("tabpanel", { name: "Profile" })).toBeInTheDocument();

    await user.click(screen.getByRole("tab", { name: "Openings" }));

    expect(screen.getAllByRole("tabpanel")).toHaveLength(1);
    expect(screen.getByRole("tabpanel", { name: "Openings" })).not.toHaveAttribute("inert");
    expect(screen.getByRole("link", { name: "Browse opportunities" })).toHaveAttribute("href", "/opportunities");
  });

  it("moves between topics with the arrow, Home and End keys", async () => {
    const user = userEvent.setup();
    render(<ProductTour />);
    await user.click(screen.getByRole("tab", { name: "Profile" }));

    await user.keyboard("{ArrowLeft}");
    expect(screen.getByRole("tab", { name: "Hiring" })).toHaveFocus();
    await user.keyboard("{ArrowRight}");
    expect(screen.getByRole("tab", { name: "Profile" })).toHaveAttribute("aria-selected", "true");
    await user.keyboard("{End}");
    expect(screen.getByRole("tab", { name: "Hiring" })).toHaveAttribute("aria-selected", "true");
    await user.keyboard("{Home}");
    expect(screen.getByRole("tab", { name: "Profile" })).toHaveFocus();
  });

  it("sends the search to the opportunities page", () => {
    render(<ProductTour />);
    const form = screen.getByRole("search");
    expect(form).toHaveAttribute("action", "/opportunities");
    expect(screen.getByRole("searchbox", { name: "Search open roles" })).toHaveAttribute("name", "q");
  });
});
