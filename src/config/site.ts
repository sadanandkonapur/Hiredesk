export const siteConfig = {
  name: "HireDesk",
  tagline:
    "Discover opportunities. Prove your skills. Build your career. Connect with the right people.",
  description:
    "HireDesk is an AI-assisted career growth and talent discovery platform for students, professionals, recruiters and companies.",
} as const;

export type PublicNavItem = {
  label: string;
  href: string;
};

/** Primary public navigation, in the order defined by the product brief. */
export const publicNav: readonly PublicNavItem[] = [
  { label: "Home", href: "/" },
  { label: "Opportunities", href: "/opportunities" },
  { label: "Talent", href: "/talent" },
  { label: "Companies", href: "/companies" },
  { label: "About", href: "/about" },
];

/** Secondary actions shown at the end of the header. */
export const authNav = {
  login: { label: "Log in", href: "/login" },
  getStarted: { label: "Get started", href: "/register" },
} as const;
