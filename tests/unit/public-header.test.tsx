import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { usePathname } from "next/navigation";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { PublicHeader } from "@/components/layout/public-header";

vi.mock("next/navigation", () => ({
  usePathname: vi.fn(() => "/about"),
}));

const mockedUsePathname = vi.mocked(usePathname);

function primaryNav() {
  return screen.getByRole("navigation", { name: "Primary" });
}

/**
 * The mobile navigation is inside a `hidden` container while closed.
 * Testing Library excludes hidden content unless asked, so pass
 * `includeHidden` to query it in the closed state.
 */
function mobileNav({ includeHidden = false }: { includeHidden?: boolean } = {}) {
  return screen.getByRole("navigation", { name: "Mobile primary", hidden: includeHidden });
}

function menuToggle() {
  return screen.getByRole("button", { name: /open menu|close menu/i });
}

describe("PublicHeader", () => {
  beforeEach(() => {
    mockedUsePathname.mockReturnValue("/about");
  });

  it("lists the primary public navigation in brief order", () => {
    render(<PublicHeader />);
    const links = within(primaryNav()).getAllByRole("link");
    expect(links.map((link) => link.textContent)).toEqual([
      "Home",
      "Opportunities",
      "Talent",
      "Companies",
      "About",
    ]);
  });

  it("marks the current page with aria-current", () => {
    render(<PublicHeader />);
    expect(within(primaryNav()).getByRole("link", { name: "About" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    expect(within(primaryNav()).getByRole("link", { name: "Home" })).not.toHaveAttribute(
      "aria-current",
    );
  });

  it("offers log in and get started actions", () => {
    render(<PublicHeader />);
    expect(screen.getAllByRole("link", { name: "Log in" })[0]).toHaveAttribute("href", "/login");
    expect(screen.getAllByRole("link", { name: "Get started" })[0]).toHaveAttribute(
      "href",
      "/register",
    );
  });

  it("starts with the mobile menu closed", () => {
    render(<PublicHeader />);
    expect(menuToggle()).toHaveAttribute("aria-expanded", "false");
    expect(mobileNav({ includeHidden: true }).closest("[id]")).toHaveAttribute("hidden");
  });

  it("opens the mobile menu, moves focus into it, and closes on Escape with focus returned", async () => {
    const user = userEvent.setup();
    render(<PublicHeader />);

    const toggle = menuToggle();
    await user.click(toggle);

    expect(toggle).toHaveAttribute("aria-expanded", "true");
    expect(mobileNav().closest("[id]")).not.toHaveAttribute("hidden");
    expect(within(mobileNav()).getByRole("link", { name: "Home" })).toHaveFocus();

    await user.keyboard("{Escape}");

    expect(toggle).toHaveAttribute("aria-expanded", "false");
    expect(mobileNav({ includeHidden: true }).closest("[id]")).toHaveAttribute("hidden");
    expect(toggle).toHaveFocus();
  });

  it("closes the mobile menu when a link is chosen", async () => {
    const user = userEvent.setup();
    // jsdom does not implement page navigation. Stop the default so the
    // click is handled by the component only.
    const preventNavigation = (event: MouseEvent) => event.preventDefault();
    document.addEventListener("click", preventNavigation, { capture: true });

    try {
      render(<PublicHeader />);
      await user.click(menuToggle());
      await user.click(within(mobileNav()).getByRole("link", { name: "Talent" }));

      expect(menuToggle()).toHaveAttribute("aria-expanded", "false");
    } finally {
      document.removeEventListener("click", preventNavigation, { capture: true });
    }
  });

  it("closes the mobile menu after navigation to another page", async () => {
    const user = userEvent.setup();
    const { rerender } = render(<PublicHeader />);

    await user.click(menuToggle());
    expect(menuToggle()).toHaveAttribute("aria-expanded", "true");

    mockedUsePathname.mockReturnValue("/talent");
    rerender(<PublicHeader />);

    expect(menuToggle()).toHaveAttribute("aria-expanded", "false");
  });

  it("does not respond to Escape when the menu is closed", () => {
    render(<PublicHeader />);
    fireEvent.keyDown(document, { key: "Escape" });
    expect(menuToggle()).toHaveAttribute("aria-expanded", "false");
  });
});
