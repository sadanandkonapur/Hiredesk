import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Reads the colour tokens from globals.css and checks the contrast pairs that
 * the design system relies on. Thresholds follow WCAG 2.2 AA:
 * - text: 4.5:1
 * - non-text UI boundaries and focus indicators: 3:1
 */
const css = readFileSync(path.resolve(process.cwd(), "src/app/globals.css"), "utf8");

function token(name: string): string {
  const match = css.match(new RegExp(`--${name}:\\s*(#[0-9a-fA-F]{6})\\s*;`));
  if (!match?.[1]) throw new Error(`Token --${name} not found in globals.css`);
  return match[1];
}

function luminance(hex: string): number {
  const value = Number.parseInt(hex.slice(1), 16);
  const channels = [(value >> 16) & 255, (value >> 8) & 255, value & 255].map((channel) => {
    const srgb = channel / 255;
    return srgb <= 0.03928 ? srgb / 12.92 : ((srgb + 0.055) / 1.055) ** 2.4;
  });
  const [r = 0, g = 0, b = 0] = channels;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(foreground: string, background: string): number {
  const a = luminance(foreground);
  const b = luminance(background);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

describe("design tokens", () => {
  const white = token("background");

  it.each([
    ["foreground", "background"],
    ["foreground-muted", "background"],
    ["foreground-muted", "surface-muted"],
    ["foreground", "surface-muted"],
    ["brand-navy", "background"],
    ["accent-foreground", "accent"],
    ["accent-foreground", "accent-hover"],
    ["accent", "background"],
    ["foreground", "surface-raised"],
    ["foreground-muted", "surface-raised"],
    ["foreground", "border"],
    ["brand-navy-foreground", "brand-navy"],
    ["gold-foreground", "gold"],
    ["success", "background"],
    ["warning", "background"],
    ["danger", "background"],
  ])("text --%s on --%s meets 4.5:1", (text, background) => {
    const ratio = contrast(token(text), token(background));
    expect(ratio, `${text} on ${background}`).toBeGreaterThanOrEqual(4.5);
  });

  it("interactive control outline meets 3:1 against the page", () => {
    expect(contrast(token("border-control"), white)).toBeGreaterThanOrEqual(3);
  });

  it("focus indicator meets 3:1 against the page", () => {
    expect(contrast(token("focus-ring"), white)).toBeGreaterThanOrEqual(3);
  });
});
