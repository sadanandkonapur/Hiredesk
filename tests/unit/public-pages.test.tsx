import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/services/employer-openings", () => ({
  loadEmployerOpenings: async () => ({
    items: [], total: 0, page: 1, totalPages: 1, unavailable: true,
  }),
}));

import HomePage from "@/app/(marketing)/page";
import OpportunitiesPage from "@/app/(marketing)/opportunities/(list)/page";
import TalentPage from "@/app/(marketing)/talent/page";
import CompaniesPage from "@/app/(marketing)/companies/page";
import AboutPage from "@/app/(marketing)/about/page";

/**
 * Each public page must render a single level-one heading and a defined
 * state. These checks do not confirm content quality; they confirm the page
 * exists and renders without fabricated data.
 */
const pages = [
  { name: "Home", Component: HomePage, heading: /Discover opportunities\. Prove your skills\./ },
  { name: "Talent", Component: TalentPage, heading: "Talent" },
  { name: "Companies", Component: CompaniesPage, heading: "Companies" },
  { name: "About", Component: AboutPage, heading: "About HireDesk" },
] as const;

describe("public pages", () => {
  it.each(pages)("$name renders exactly one level-one heading", ({ Component, heading }) => {
    render(<Component />);
    const headings = screen.getAllByRole("heading", { level: 1 });
    expect(headings).toHaveLength(1);
    expect(headings[0]).toHaveTextContent(heading);
  });

  it.each(pages)("$name does not render placeholder or lorem text", ({ Component }) => {
    const { container } = render(<Component />);
    expect(container.textContent ?? "").not.toMatch(/lorem ipsum|placeholder text|john doe|jane doe/i);
  });

  it("opportunities page renders a level-one heading and an empty state when database is unavailable", async () => {
    const ui = await OpportunitiesPage({ searchParams: Promise.resolve({}) });
    render(ui);
    const headings = screen.getAllByRole("heading", { level: 1 });
    expect(headings).toHaveLength(1);
    expect(headings[0]).toHaveTextContent("Opportunity Radar");
    expect(
      screen.getByRole("heading", { name: "Opportunities are not available right now" }),
    ).toBeInTheDocument();
  });

  it("searches all roles from the homepage", () => {
    render(<HomePage />);
    const form = screen.getByRole("search");
    expect(form).toHaveAttribute("action", "/opportunities");
    expect(form).toHaveFormValues({ roles: "all", q: "" });
    expect(screen.getByRole("searchbox", { name: "Search open roles" })).toHaveAttribute("name", "q");
  });

  it("home page has no statistics or testimonials", () => {
    const { container } = render(<HomePage />);
    expect(container.textContent ?? "").not.toMatch(/\d[\d,]*\+?\s*(users|companies|jobs|hires|candidates)/i);
    expect(screen.queryByText(/testimonial|what our users say/i)).not.toBeInTheDocument();
  });
});
