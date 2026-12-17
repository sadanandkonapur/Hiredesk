import { readdirSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { authNav, publicNav } from "@/config/site";

// Vitest runs from the project root (npm scripts do the same).
const appDir = path.resolve(process.cwd(), "src/app");

/**
 * Converts every page.tsx under src/app into the URL it serves, removing
 * route-group folders such as (marketing), which do not appear in URLs.
 */
function servedRoutes(): Set<string> {
  const pageFiles = readdirSync(appDir, { recursive: true, encoding: "utf8" }).filter(
    (entry) => path.basename(entry) === "page.tsx",
  );

  return new Set(
    pageFiles.map((file) => {
      const segments = path
        .dirname(file)
        .split(path.sep)
        .filter((segment) => segment !== "." && !(segment.startsWith("(") && segment.endsWith(")")));
      return segments.length === 0 ? "/" : `/${segments.join("/")}`;
    }),
  );
}

describe("navigation links", () => {
  const routes = servedRoutes();

  it.each(publicNav.map((item) => [item.label, item.href]))(
    "primary link %s resolves to a page (%s)",
    (_label, href) => {
      expect(routes.has(href as string)).toBe(true);
    },
  );

  it.each([authNav.login, authNav.getStarted].map((item) => [item.label, item.href]))(
    "account link %s resolves to a page (%s)",
    (_label, href) => {
      expect(routes.has(href as string)).toBe(true);
    },
  );
});
